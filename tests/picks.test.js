import test from 'node:test';
import assert from 'node:assert/strict';
import { categoryPlates, stepsFromFront } from '../src/utils/picks.js';
import { products } from '../src/data/products.js';
import { categories } from '../src/data/categories.js';

test('every category gets a plate with its number of dishes and its lowest price', () => {
  const plates = categoryPlates(categories, products, []);
  assert.deepEqual(plates.map(({ id }) => id), categories.map(({ id }) => id));
  const crispy = plates.find(({ id }) => id === 'krysby');
  assert.deepEqual([crispy.name, crispy.count, crispy.from], ['كريسبي', 5, 20]);
});

test('unavailable dishes do not count, and a category with nothing left drops out', () => {
  const sold = products.map((product) => (['chicken-sandwich', 'wjbh-krysby-frdyh-4-qta'].includes(product.id) ? { ...product, isAvailable: false } : product));
  const plates = categoryPlates(categories, sold, []);
  assert.equal(plates.length, categories.length - 1);
  assert.equal(plates.find(({ id }) => id === 'krysby').from, 25);
  assert.deepEqual(categoryPlates([], [], []), []);
});

test('places are counted the short way round the loop', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map((index) => stepsFromFront(index, 0, 5)), [0, 1, 2, -2, -1]);
  assert.deepEqual([0, 1, 2, 3, 4].map((index) => stepsFromFront(index, 4, 5)), [1, 2, -2, -1, 0]);
});
