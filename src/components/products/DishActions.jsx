import { useRef } from 'react';
import { Plus } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import QuantitySelector from './QuantitySelector';

/** “Add” becomes a stepper once the dish is in the cart; keyboard focus follows the swap. */
export default function DishActions({ product, onAdd }) {
  const { addItem, changeQuantity, getQuantity } = useCart();
  const root = useRef();
  const quantity = getQuantity(product.id);

  function moveFocus(selector) {
    requestAnimationFrame(() => root.current?.querySelector(selector)?.focus({ preventScroll: true }));
  }
  function add() {
    addItem(product.id);
    onAdd?.();
    moveFocus('.quantity-selector button:last-child');
  }
  function change(delta) {
    changeQuantity(product.id, delta);
    if (quantity + delta <= 0) moveFocus('.add-button');
  }

  return (
    <div ref={root} className="product-actions">
      <button className="add-button" type="button" hidden={quantity > 0} onClick={add} disabled={!product.isAvailable} aria-label={`إضافة ${product.name} للسلة`}><Plus size={20} strokeWidth={2.6} aria-hidden="true" /><span>إضافة</span></button>
      <QuantitySelector name={product.name} quantity={quantity} onChange={change} hidden={quantity === 0} canIncrease={product.isAvailable} />
    </div>
  );
}
