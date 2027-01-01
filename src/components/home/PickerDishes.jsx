import { useCart } from '../../context/CartContext';
import useDishRoute from '../../hooks/useDishRoute';
import { formatPrice } from '../../utils/format';
import { getDishView } from '../../utils/offers';
import DishActions from '../products/DishActions';
import Plate from '../ui/Plate';

/** The first few dishes of the category in front, ready to order without leaving the picker. */
export default function PickerDishes({ dishes }) {
  const { activeOffers } = useCart();
  const { openDish } = useDishRoute();
  return (
    <ul className="picker-dishes">
      {dishes.map((product) => {
        const dish = getDishView(product, activeOffers);
        return <li key={product.id} className="picker-dish">
          <button className="picker-open" type="button" aria-haspopup="dialog" aria-label={`تفاصيل ${dish.title}`} onClick={() => openDish(product.id)}><Plate src={dish.image} /></button>
          <div>
            <strong>{dish.title}</strong>
            {dishes.length === 1 && dish.description && <p>{dish.description}</p>}
            <div className="picker-buy"><bdi dir="rtl">{formatPrice(dish.price)}</bdi><DishActions product={product} /></div>
          </div>
        </li>;
      })}
    </ul>
  );
}
