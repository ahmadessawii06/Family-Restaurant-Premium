/** Where everything around the bucket goes. tests/showLayout.test.js checks that nothing here stands inside anything else. */

/** Each item's radius and height at full size. */
export const SIZES = {
  bottle: { radius: 0.4, height: 2.7 },
  can: { radius: 0.31, height: 1.6 },
  cheddar: { radius: 0.436, height: 0.4 },
  chili: { radius: 0.458, height: 0.36 },
  barbecue: { radius: 0.458, height: 0.36 },
  bun: { radius: 0.55, height: 0.55 },
};

const FLOOR = -1.235;
export const FLOOR_TILT = 0.14;
/** Height of an item's middle when it stands beside the bucket, on a floor that tips towards the visitor. */
export const standHeight = (size, z, scale) => FLOOR - z * FLOOR_TILT + (SIZES[size].height * scale) / 2;

/**
 * stand: beside the bucket — x, z, size, lean, lift off the floor.
 * orbit: circling the bucket — angle, height.
 * dip: the dipping scene — x, y, z, size, tilt, lean.
 * serve: on the table — place out of eight, distance from the middle, size.
 */
export const EXTRAS = [
  { name: 'coke', size: 'bottle', stand: [-1.72, -0.72, 0.95, 0, 0], orbit: [2.4, 0.9], dip: [1.82, 0.42, -1.7, 1, 0.05, -0.08], serve: [0, 1.45, 0.74], upright: true },
  { name: 'can', size: 'can', stand: [-1.5, 0.74, 0.95, 0, 0], orbit: [1.2, 1.9], dip: [0.94, 0.12, -1.7, 1.08, 0.08, -0.04], serve: [2, 1.45, 0.82], upright: true },
  { name: 'zero', size: 'can', stand: [-1.96, 0.2, 0.95, 0, 0], orbit: [3.7, 2.2], dip: [-0.02, 0, -1.7, 1.08, 0.08, 0], serve: [5, 1.45, 0.82], upright: true },
  { name: 'fanta', size: 'bottle', stand: [1.68, -0.8, 0.95, 0, 0], orbit: [5.6, 0.7], dip: [-0.9, 0.42, -1.7, 1, 0.05, 0.04], serve: [3, 1.45, 0.74], upright: true },
  { name: 'sprite', size: 'bottle', stand: [2.12, -1.52, 0.95, 0, 0], orbit: [0.4, 1.4], dip: [-1.76, 0.42, -1.7, 1, 0.05, 0.08], serve: [6, 1.45, 0.74], upright: true },
  { name: 'bunA', size: 'bun', stand: [1.78, 0.42, 0.95, 0, 0], orbit: [0.5, -0.4], dip: [-1.12, -0.12, -0.6, 0.95, 0.3, 0.1], serve: [6.77, 3.05, 0.86] },
  { name: 'bunB', size: 'bun', stand: [1.76, 0.4, 0.95, 0.06, 0.5], orbit: [3.3, -0.5], dip: [1.15, -0.12, -0.6, 0.95, 0.3, -0.1], serve: [7.23, 3.05, 0.86] },
  { name: 'cheddar', size: 'cheddar', stand: [-0.88, 1.52, 0.95, 0, 0], orbit: [4.5, 0.3], dip: [-1.5, -1.05, 0.5, 1.22, 0.55, 0], serve: [1, 1.45, 0.88] },
  { name: 'chili', size: 'chili', stand: [1.95, 1.36, 0.9, 0, 0], orbit: [1.7, 0.2], dip: [1.5, -1.05, 0.5, 1.22, 0.55, 0], serve: [4, 1.45, 0.88] },
  { name: 'barbecue', size: 'barbecue', stand: [1, 1.5, 0.95, 0, 0], orbit: [0, 2.3], dip: [0, -1.02, 0.95, 1.85, 0.5, 0], serve: [7, 1.45, 0.88] },
];

export const PLATE = { radius: 0.97, scale: 0.92 };
export const TABLE = { radius: 4.1, plates: 7, ring: 3.05, top: -0.02 };
export const place = (slot, distance) => {
  const angle = (slot / 8) * Math.PI * 2 + Math.PI / 2;
  return [Math.cos(angle) * distance, Math.sin(angle) * distance];
};
export const FRIES_SLOT = 1;
export const SALAD_SLOT = 4;

const row = (slot, gap, y, count) => Array.from({ length: count }, (_, i) => ({ slot, x: (i - (count - 1) / 2) * gap, z: 0, y, turn: i % 2 ? Math.PI : 0 }));
const fan = (slot, reach, y) => [0, 1, 2].map((i) => {
  const angle = (i / 3) * Math.PI * 2 + 0.5;
  return { slot, x: Math.cos(angle) * reach, z: Math.sin(angle) * reach, y, turn: angle - Math.PI / 2 };
});
const across = (slot, y) => ({ slot, x: 0, z: 0, y, turn: Math.PI / 2 });
/** The chicken's places on the plates, laid side by side; a spare piece lies across the top. */
export const SEATS = {
  drumstick: [...row(0, 0.5, 0.31, 3), ...row(3, 0.5, 0.31, 3), across(3, 0.83)],
  strip: row(2, 0.4, 0.2, 3),
  tender: row(6, 0.46, 0.22, 3),
  thigh: [...fan(5, 0.45, 0.37), across(5, 0.98)],
};
