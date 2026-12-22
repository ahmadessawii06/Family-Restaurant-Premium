import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoOrder, loadDemoOrder } from '../src/services/staticOrders.js';
import { products } from '../src/data/products.js';
import { categories } from '../src/data/categories.js';
import { existsSync } from 'node:fs';

test('a demo order is marked as one, keeps the cart prices and needs its own token to open', () => {
  const order = createDemoOrder({ name: 'أحمد', phone: '0599123456', fulfillmentType: 'pickup', deliveryAddress: '', notes: '' }, [
    { id: 'broast-4', name: 'بروست ٤ قطع', price: 35, quantity: 2, subtotal: 70 }, { id: 'hot-wings', name: 'جنحان حار', price: 28, quantity: 1, subtotal: 28 },
  ]);
  assert.equal(order.isDemo, true);
  assert.equal(order.productsSubtotal, 98);
  assert.deepEqual(order.items.map((item) => [item.productId, item.unitPrice, item.lineTotal]), [['broast-4', 35, 70], ['hot-wings', 28, 28]]);
  assert.equal(loadDemoOrder(order.id, order.confirmationToken), order);
  assert.equal(loadDemoOrder(order.id, 'wrong'), null);
});

test('static products have unique ids, valid prices, a real category and an existing image', () => {
  assert.equal(new Set(products.map((product) => product.id)).size, products.length);
  for (const product of products) {
    assert.ok(product.price > 0, product.id);
    assert.ok(categories.some((category) => category.id === product.categoryId), product.id);
    assert.ok(existsSync(new URL(`../public${product.image}`, import.meta.url)), product.id);
  }
});
