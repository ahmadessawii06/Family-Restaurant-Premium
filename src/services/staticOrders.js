import { createAccessToken } from '../utils/identifiers.js';

// Without a backend nobody receives the order. It stays in this tab, marked as a demo, so the pages can say so.
const KEY = 'family-menu-demo-order-v1';
let lastOrder = null;

export function createDemoOrder(values, items) {
  const id = [...crypto.getRandomValues(new Uint8Array(12))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  const order = {
    id, isDemo: true, orderNumber: `DEMO-${id.slice(0, 6).toUpperCase()}`, status: 'new', createdAt: new Date().toISOString(),
    customer: { name: values.name, phone: values.phone }, fulfillmentType: values.fulfillmentType,
    deliveryAddress: values.deliveryAddress, notes: values.notes,
    items: items.map(({ id: productId, name, image, price, quantity, subtotal }) => ({ productId, name, image, quantity, unitPrice: price, lineTotal: subtotal })),
    productsSubtotal: items.reduce((total, item) => total + item.subtotal, 0),
    confirmationToken: createAccessToken(),
  };
  lastOrder = order;
  try { sessionStorage.setItem(KEY, JSON.stringify(order)); } catch { /* The in-memory copy still shows the confirmation. */ }
  return order;
}

export function loadDemoOrder(id, token) {
  let order = lastOrder;
  try { order = JSON.parse(sessionStorage.getItem(KEY)) || order; } catch { /* Use the in-memory copy. */ }
  return order && order.id === id && order.confirmationToken === token ? order : null;
}
