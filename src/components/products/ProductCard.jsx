import { useRef } from 'react';
import { Flame } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import useDishRoute from '../../hooks/useDishRoute';
import { formatPrice } from '../../utils/format';
import { getDishView } from '../../utils/offers';
import { flyToCart } from '../../utils/motion';
import Plate from '../ui/Plate';
import DishActions from './DishActions';

export default function ProductCard({ product, offer }) {
  const { activeOffers } = useCart();
  const { openDish } = useDishRoute();
  const card = useRef();
  const dish = getDishView(product, activeOffers, offer);
  return (
    <article ref={card} className="product-card" data-product-id={product.id}>
      <button className="product-open" type="button" aria-haspopup="dialog" aria-label={`تفاصيل ${dish.title}`} onClick={() => openDish(product.id)}>
        <Plate src={dish.image} />
      </button>
      <div className="product-body">
        {(dish.badge || product.isSpicy) && <div className="product-tags">
          {dish.badge && <span className={`product-badge ${dish.isOffer ? 'product-badge--offer' : ''}`}>{dish.badge}</span>}
          {product.isSpicy && <span className="spicy-badge"><Flame size={14} aria-hidden="true" />حار</span>}
        </div>}
        <h3>{dish.title}</h3>
        <p>{dish.description}</p>
        <div className="product-foot">
          <div className="product-price">{dish.isOffer && <del>{formatPrice(dish.originalPrice)}</del>}<span>{formatPrice(dish.price)}</span></div>
          <DishActions product={product} onAdd={() => flyToCart(card.current?.querySelector('.plate'))} />
        </div>
      </div>
    </article>
  );
}
