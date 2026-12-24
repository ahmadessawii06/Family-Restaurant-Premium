import test from 'node:test';
import assert from 'node:assert/strict';
import { choosePicks, stepsFromFront } from '../src/utils/picks.js';
import { products } from '../src/data/products.js';
import { categories } from '../src/data/categories.js';

test('every category sends one dish: the one in its picture, or else its cheapest', () => {
  const picks = choosePicks(products, categories);
  assert.deepEqual(picks.map(({ category }) => category.id), categories.map(({ id }) => id));
  for (const { product, category } of picks) {
    const dishes = products.filter(({ categoryId }) => categoryId === category.id);
    const pictured = dishes.find(({ image }) => image === category.image);
    if (pictured) assert.equal(product.id, pictured.id);
    else assert.equal(product.price, Math.min(...dishes.map(({ price }) => price)));
  }
});

test('unavailable dishes are never shown, and a category with nothing left drops out', () => {
  const sold = products.map((product) => (product.id === 'chicken-sandwich' || product.id === 'golden-fries' ? { ...product, isAvailable: false } : product));
  const picks = choosePicks(sold, categories);
  assert.equal(picks.length, categories.length - 1);
  assert.ok(picks.every(({ product }) => product.isAvailable));
  assert.deepEqual(choosePicks([], []), []);
});

test('places are counted the short way round the loop', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map((index) => stepsFromFront(index, 0, 5)), [0, 1, 2, -2, -1]);
  assert.deepEqual([0, 1, 2, 3, 4].map((index) => stepsFromFront(index, 4, 5)), [1, 2, -2, -1, 0]);
});
