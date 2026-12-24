import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { EXTRAS, PLATE, SIZES, TABLE, place, standHeight } from '../src/components/show/layout.js';
import { body, keepApart } from '../src/components/show/space.js';

// Upright cylinders: [name, x, y, z, radius, height].
function apart(items) {
  items.forEach((a, i) => items.slice(i + 1).forEach((b) => {
    const side = Math.hypot(a[1] - b[1], a[3] - b[3]) - a[4] - b[4];
    const over = Math.abs(a[2] - b[2]) - (a[5] + b[5]) / 2;
    assert.ok(Math.max(side, over) > -0.03, `${a[0]} is inside ${b[0]} by ${Math.min(-side, -over).toFixed(2)}`);
  }));
}
const solid = ({ name, size }, x, y, z, scale) => [name, x, y, z, SIZES[size].radius * scale, SIZES[size].height * scale];
// The bucket widens upwards, so it is checked in slices.
const bucket = Array.from({ length: 10 }, (_, i) => ['bucket', 0, -1.1 + i * 0.245, 0, 1.02 + ((i + 0.5) / 10) * 0.34, 0.2]);

test('nothing beside the bucket stands inside anything else', () => {
  const items = EXTRAS.map((extra) => {
    const [x, z, scale, , lift] = extra.stand;
    return solid(extra, x, standHeight(extra.size, z, scale) + lift, z, scale);
  });
  apart(items);
  for (const item of items) for (const slice of bucket) apart([item, slice]);
});

test('nothing in the dipping scene stands inside anything else', () => {
  apart(EXTRAS.map((extra) => solid(extra, extra.dip[0], extra.dip[1], extra.dip[2], extra.dip[3])));
});

test('nothing on the table stands inside anything else, or hangs over its edge', () => {
  const items = EXTRAS.map((extra) => {
    const [x, z] = place(extra.serve[0], extra.serve[1]);
    return solid(extra, x, (SIZES[extra.size].height * extra.serve[2]) / 2, z, extra.serve[2]);
  });
  for (let slot = 0; slot < TABLE.plates; slot += 1) items.push(['plate', place(slot, TABLE.ring)[0], 0.06, place(slot, TABLE.ring)[1], PLATE.radius * PLATE.scale, 0.12]);
  items.push(['bucket', 0, 0.55, 0, 0.65, 1.1]);
  apart(items);
  for (const [name, x, , z, radius] of items) assert.ok(Math.hypot(x, z) + radius <= TABLE.radius, name);
});

test('things flying through each other are pushed apart', () => {
  const things = [[2, 0], [2.1, 0.1], [2, -0.2]].map(([x, y]) => {
    const mesh = new Group();
    mesh.position.set(x, y, 0);
    return { ...body(mesh, 0.4, 0.3), weight: 1 };
  });
  const from = things.map(({ mesh }) => mesh.position.clone());
  for (let frame = 0; frame < 60; frame += 1) {
    things.forEach(({ mesh }, i) => mesh.position.copy(from[i]));
    keepApart(things, { x: 0, y: 0, z: 0 }, 1, 1 / 60);
  }
  for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) assert.ok(things[i].mesh.position.distanceTo(things[j].mesh.position) > 0.57);
  for (const { mesh } of things) assert.ok(Math.hypot(mesh.position.x, mesh.position.z) > 1.68);
});
