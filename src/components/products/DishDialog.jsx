import { useLayoutEffect, useRef } from 'react';
import { Flame, X } from 'lucide-react';
import { Link } from 'react-router';
import { useCart } from '../../context/CartContext';
import { useMenu } from '../../context/MenuContext';
import useDishRoute from '../../hooks/useDishRoute';
import { formatPrice } from '../../utils/format';
import { getDishView } from '../../utils/offers';
import Plate from '../ui/Plate';
import DishActions from './DishActions';

function DishSheet({ product, onClose }) {
  const { activeOffers, getQuantity } = useCart();
  const dialog = useRef();
  const dish = getDishView(product, activeOffers);
  // A layout effect closes the dialog before React removes it, so focus returns to the dish that opened it.
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog} className="dish-dialog" aria-labelledby="dish-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === dialog.current) onClose(); }}
    >
      <div className="dish-sheet">
        <button className="dish-close" type="button" aria-label="إغلاق التفاصيل" onClick={onClose}><X size={24} aria-hidden="true" /></button>
        <div className="dish-cloth"><Plate src={dish.image} alt={product.name} eager /></div>
        <div className="dish-info">
          {(dish.badge || product.isSpicy) && <div className="product-tags">
            {dish.badge && <span className={`product-badge ${dish.isOffer ? 'product-badge--offer' : ''}`}>{dish.badge}</span>}
            {product.isSpicy && <span className="spicy-badge"><Flame size={14} aria-hidden="true" />حار</span>}
          </div>}
          <h2 id="dish-title">{dish.title}</h2>
          <p>{dish.description}</p>
          <div className="dish-buy">
            <div className="product-price">{dish.isOffer && <del>{formatPrice(dish.originalPrice)}</del>}<span>{formatPrice(dish.price)}</span></div>
            <DishActions product={product} />
          </div>
          {!product.isAvailable && <p className="cart-unavailable">غير متوفر حاليًا</p>}
          {getQuantity(product.id) > 0 && <Link className="dish-cart-link" to="/cart">راجع السلة</Link>}
        </div>
      </div>
    </dialog>
  );
}

export default function DishDialog() {
  const { products } = useMenu();
  const { dishId, closeDish } = useDishRoute();
  const product = dishId && products.find((entry) => entry.id === dishId);
  return product ? <DishSheet key={product.id} product={product} onClose={closeDish} /> : null;
}
