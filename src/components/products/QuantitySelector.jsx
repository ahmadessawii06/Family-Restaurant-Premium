import { Minus, Plus } from 'lucide-react';
import { MAX_QUANTITY } from '../../utils/cart';

export default function QuantitySelector({ name, quantity, onChange, canIncrease = true, hidden = false, min = 0 }) {
  return (
    <div className="quantity-selector" dir="ltr" role="group" aria-label={`كمية ${name}`} hidden={hidden}>
      <button type="button" disabled={quantity <= min} aria-label={`تقليل كمية ${name}`} onClick={() => onChange(-1)}><Minus size={18} strokeWidth={2.6} aria-hidden="true" /></button>
      <output aria-label={`عدد ${name}`}><span key={quantity}>{quantity}</span></output>
      <button type="button" disabled={!canIncrease || quantity >= MAX_QUANTITY} aria-label={`زيادة كمية ${name}`} onClick={() => onChange(1)}><Plus size={18} strokeWidth={2.6} aria-hidden="true" /></button>
    </div>
  );
}
