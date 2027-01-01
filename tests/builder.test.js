import test from 'node:test';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { products } from '../src/data/products.js';
import { categories } from '../src/data/categories.js';
import { BUCKET, arrange, getBuildTotal, getCutout, getExtras, getPieces, isExtra } from '../src/utils/builder.js';

const find = (id) => products.find((product) => product.id === id);

test('extras are the available sides and drinks, and never a meal', () => {
  const extras = getExtras(products, categories);
  assert.equal(extras.length, 12);
  assert.ok(extras.every((extra) => isExtra(extra, categories)));
  assert.equal(isExtra(find('brwst-6-qta'), categories), false);
  const soldOut = products.map((product) => (product.id === 'khbz' ? { ...product, isAvailable: false } : product));
  assert.ok(!getExtras(soldOut, categories).some((extra) => extra.id === 'khbz'));
});

test('every extra on the menu has its cut-out picture, and every picture exists', async () => {
  const extras = getExtras(products, categories).map(getCutout);
  assert.ok(extras.every((cutout) => !cutout.plate));
  const pieces = products.flatMap((product) => getPieces(product, categories, []));
  for (const src of new Set([...extras, ...pieces].map((cutout) => cutout.src).concat(Object.values(BUCKET)))) await access(new URL(`../public${src}`, import.meta.url));
});

test('a dish without a cut-out comes on its own plate', () => {
  assert.deepEqual(getCutout({ id: 'new', image: '/images/new.webp' }), { src: '/images/new.webp', size: 0.28, tall: false, plate: true });
});

test('extras each get their own spot, and a crowd is counted rather than stacked', () => {
  const can = { cutout: getCutout(find('kwkakwla330m')) };
  const sauce = { cutout: getCutout(find('albh-sws-barbkyw')) };
  const placed = arrange([...Array.from({ length: 20 }, () => can), ...Array.from({ length: 20 }, () => sauce)]);
  assert.equal(new Set(placed.map(({ x, y }) => `${x},${y}`)).size, placed.length);
  assert.ok(placed.length < 40);
});

test('the bucket gets the pieces of its meal, and never more than it has room for', () => {
  const extras = Array.from({ length: 30 }, () => find('khbz'));
  assert.equal(getPieces(find('brwst-6-qta'), categories, extras, 5).length, 12);
  assert.match(getPieces(find('wjbh-krysby-frdyh-5-qta'), categories, [])[0].src, /strip/);
  assert.equal(getPieces(find('chicken-sandwich'), categories, [], 2).length, 2);
});

test('the total multiplies the meal, adds each extra once, and keeps exact agorot', () => {
  assert.equal(getBuildTotal(25, 2, [{ price: 1 }, { price: 3 }]), 54);
  assert.equal(getBuildTotal(0.1, 3, [{ price: 0.2 }]), 0.5);
});
