import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSearch, searchProducts } from '../src/utils/search.js';
import { products } from './helpers/sampleMenu.js';
import { categories } from './helpers/sampleMenu.js';

const find = (query) => searchProducts(products, categories, query).map((product) => product.id);

test('search folds Arabic spelling variants, diacritics and digits', () => {
  assert.equal(normalizeSearch('لمّة'), normalizeSearch('لمه'));
  assert.equal(normalizeSearch('أَصل'), 'اصل');
  // Descriptions count too: the 8-piece broast is golden and comes with fries.
  assert.deepEqual(find('بطاطه ذهبيه'), ['broast-8', 'golden-fries']);
  assert.deepEqual(find('بطاطه ساخنه'), ['golden-fries']);
  assert.deepEqual(find('بروست 4'), ['broast-4']);
});

test('search matches category names, needs every word, and ignores blank queries', () => {
  assert.ok(find('مشروبات').includes('cold-drink'));
  assert.deepEqual(find('جنحان حار'), ['hot-wings']);
  assert.deepEqual(find('بيتزا'), []);
  assert.deepEqual(find('  '), []);
});
