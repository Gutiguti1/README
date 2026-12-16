/*
 * World layout for the polymer-clay biochar diorama.
 * The slab is 40 x 40 units, centered on the origin, main grass top at y = 0.
 * Default camera looks from (+x, +z), so on screen:
 *   top/back (-x, -z)  Processing plateau   right (+x, -z)  Biochar reactor
 *   left     (-x, +z)  Cropland             front (+x, +z)  Biochar returns to soil
 */

export const HALF = 20;
export const SLAB_BOTTOM = -2.85;
export const PLATEAU_Y = 3.1;

/** Rounded rectangle footprint of the raised Processing plateau. */
export const PLATEAU = {
  x0: -18.3,
  x1: 2.0,
  z0: -18.9,
  z1: -1.8,
  radius: 3.1,
  top: PLATEAU_Y,
};

/** Three tilled cropland beds in the (-x, +z) quadrant. */
export const CROP_BEDS = [
  { id: 'corn', x0: -16.4, x1: -12.3, z0: 1.6, z1: 17.6 },
  { id: 'tall', x0: -11.4, x1: -7.2, z0: 1.6, z1: 17.6 },
  { id: 'bush', x0: -6.3, x1: -1.4, z0: 1.6, z1: 17.6 },
];

/** Processing barn seated on the raised plateau, barrel axis along +x, doorway facing +x. */
export const BARN = {
  x: -8.8,
  y: PLATEAU_Y,
  z: -11.2,
  radius: 2.95,
  wall: 1.2,
  length: 6.8,
};

/** Sloped biomass conveyor emerging from the barn's +z side wall down onto the plateau grass. */
export const CONVEYOR = {
  from: [-10.7, PLATEAU_Y + 0.34, -3.0],
  to: [-10.7, PLATEAU_Y + 2.1, -8.3],
};

/** Biochar reactor pad and stationary horizontal drum in the (+x, -z) quadrant. */
export const PAD = {
  x0: 7.9,
  x1: 14.8,
  z0: -12.9,
  z1: -5.3,
  top: 0.42,
};

export const REACTOR = {
  x: 11.1,
  y: PAD.top + 2.25,
  z: -9.1,
  radius: 2.15,
  length: 5.5,
};

export const REACTOR_CHUTE = {
  from: [13.25, PAD.top + 1.85, -8.8],
  to: [15.85, 0.36, -6.55],
};

export const CHAR_MOUND = {
  x: 16.4,
  z: -5.6,
  r: 2.1,
};

/** Foreground soil return beds in the (+x, +z) quadrant. */
export const SOIL_BEDS = {
  frontCrops: { x0: 1.8, x1: 12.2, z0: 11.4, z1: 18.5 },
  midCrops: { x0: 1.0, x1: 7.4, z0: 5.8, z1: 10.6 },
  sidePatch: { x0: 8.6, x1: 12.4, z0: 8.2, z1: 10.4 },
  charStrip: { x0: 14.0, x1: 19.65, z0: 9.2, z1: 19.55 },
};

/** Winding sandy-tan clay dirt path centerline [x, y, z] from bottom-right edge up to the plateau. */
export const PATH_POINTS = [
  [19.75, 0.05, 7.6],
  [14.8, 0.05, 7.1],
  [9.2, 0.05, 5.7],
  [4.0, 0.05, 3.6],
  [1.9, 0.05, 0.3],
  [3.6, 0.05, -3.5],
  [5.4, 0.14, -7.2],
  [4.6, 1.4, -10.8],
  [2.5, PLATEAU_Y + 0.04, -13.0],
  [-0.2, PLATEAU_Y + 0.05, -13.1],
];

/** Short dirt spur connecting the main path to the front-left of the reactor pad. */
export const PATH_BRANCH = [
  [5.0, 0.05, -6.6],
  [6.6, 0.05, -7.5],
  [8.0, 0.05, -8.0],
];

export const DETAIL_LAYER = 1;
