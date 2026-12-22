import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router';
import { useCart } from '../../context/CartContext';
import { formatPrice, formatItemCount } from '../../utils/format';
import Plate from '../ui/Plate';

export default function CartButton() {
  const { count, total, items } = useCart();
  if (!count) return null;
  return (
    <aside className="cart-summary" aria-label="ملخص السلة">
      <div className="cart-summary-plates" aria-hidden="true">{items.slice(-3).map((item) => <Plate key={item.id} src={item.image} eager />)}</div>
      <div className="cart-summary-total"><span>{formatItemCount(count)}</span><strong key={total}>{formatPrice(total)}</strong></div>
      <Link to="/cart" className="cart-summary-action">عرض السلة<ChevronLeft size={22} aria-hidden="true" /></Link>
    </aside>
  );
}
