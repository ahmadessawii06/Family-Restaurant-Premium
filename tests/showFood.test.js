import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readPieces } from '../src/components/show/food.js';
import { pileFries } from '../src/components/show/models.js';

test('the scanned food file holds sound pieces and stays small', () => {
  const file = fs.readFileSync(new URL('../public/models/show/pieces.bin', import.meta.url));
  const pieces = readPieces(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
  assert.deepEqual(Object.keys(pieces).sort(), ['bread', 'cap', 'drumstick', ...Array.from({ length: 8 }, (_, i) => `fry${i + 1}`), 'lid', 'salad', 'strip', 'tender']);
  for (const [name, geometry] of Object.entries(pieces)) {
    const { position, normal, uv } = geometry.attributes;
    assert.equal(normal.count, position.count, name);
    assert.equal(uv.count, position.count, name);
    assert.ok(geometry.index.array.every((i) => i < position.count), name);
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    const longest = Math.max(max.x - min.x, max.y - min.y, max.z - min.z);
    const [least, most] = name.startsWith('fry') ? [0.35, 1.05] : name === 'lid' ? [0.5, 0.65] : name === 'cap' ? [0.2, 0.3] : [1, 2];
    assert.ok(longest > least && longest < most, `${name} is ${longest} long`);
  }
  assert.ok(file.length < 600_000);
});

test('the fries heap stays on its plate and above it', () => {
  const heap = pileFries([{ length: 0.9, thick: 0.12 }, { length: 0.5, thick: 0.1 }], 64);
  assert.equal(heap.length, 64);
  for (const [, matrix] of heap) {
    const [x, y, z] = matrix.elements.slice(12, 15);
    assert.ok(Math.hypot(x, z) < 0.6, 'a fry fell off the plate');
    assert.ok(y > 0 && y < 0.7, `a fry floats at ${y}`);
  }
});
