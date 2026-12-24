import { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMenu } from '../../context/MenuContext';
import { useCart } from '../../context/CartContext';
import { formatPrice } from '../../utils/format';
import { getDishView } from '../../utils/offers';
import { flyToCart } from '../../utils/motion';
import { choosePicks, stepsFromFront } from '../../utils/picks';
import FoodIcon from '../ui/FoodIcon';
import Plate from '../ui/Plate';
import DishActions from '../products/DishActions';
import '../../styles/picker.css';

/** «شو جاي على بالك؟»: the turning table's plates in a row to swipe through. The one in front can go straight into the cart. */
export default function MealPicker({ onSelect }) {
  const { categories, products } = useMenu();
  const { activeOffers } = useCart();
  const [turn, setTurn] = useState(0);
  const [dragging, setDragging] = useState(false);
  const row = useRef();
  const drag = useRef(null);
  const suppressClick = useRef(false);
  const picks = useMemo(() => choosePicks(products, categories), [products, categories]);
  if (!picks.length) return null;

  const front = ((turn % picks.length) + picks.length) % picks.length;
  const { product, category } = picks[front];
  const dish = getDishView(product, activeOffers);
  const move = (steps) => setTurn((value) => value + steps);

  function start(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    suppressClick.current = false;
    drag.current = { id: event.pointerId, x: event.clientX, distance: 0, active: false };
  }
  function follow(event) {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    state.distance = event.clientX - state.x;
    if (!state.active) {
      if (Math.abs(state.distance) < 8) return;
      state.active = true;
      suppressClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    }
    row.current.style.setProperty('--drag', `${state.distance}px`);
  }
  function end(event) {
    const state = drag.current;
    drag.current = null;
    if (!state?.active) return;
    row.current.style.setProperty('--drag', '0px');
    setDragging(false);
    // The next meal waits on the left, so pulling to the right brings it in.
    if (event.type !== 'pointercancel' && Math.abs(state.distance) > 45) move(Math.sign(state.distance));
  }
  function swallowDragClick(event) {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }
  function onKeyDown(event) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? 1 : -1);
  }

  return (
    <section className="picker" aria-labelledby="picker-title">
      <h2 id="picker-title">شو جاي على بالك؟</h2>
      <div className="picker-stage" role="group" aria-label="تنقّل بين الوجبات بسهمي لوحة المفاتيح" onKeyDown={onKeyDown}>
        <button className="picker-arrow picker-arrow--back" type="button" aria-label="الوجبة السابقة" onClick={() => move(-1)}><ChevronRight size={28} strokeWidth={2.6} aria-hidden="true" /></button>
        {/* The arrows and the text below do the same job, so assistive tech skips the pictures. */}
        <div
          ref={row} className={`picker-row${dragging ? ' is-dragging' : ''}`} aria-hidden="true"
          onPointerDown={start} onPointerMove={follow} onPointerUp={end} onPointerCancel={end} onClickCapture={swallowDragClick}
        >
          {picks.map((pick, index) => {
            const away = stepsFromFront(index, front, picks.length);
            return (
              <div key={pick.product.id} className={`picker-meal${away === 0 ? ' is-front' : ''}`} style={{ '--away': away, '--far': Math.abs(away) }} onClick={() => away && move(away)}>
                <Plate src={pick.category.image} eager fallback={<FoodIcon name={pick.category.icon} />} />
                <span className="picker-caption">{getDishView(pick.product, activeOffers).title}</span>
              </div>
            );
          })}
        </div>
        <button className="picker-arrow picker-arrow--next" type="button" aria-label="الوجبة التالية" onClick={() => move(1)}><ChevronLeft size={28} strokeWidth={2.6} aria-hidden="true" /></button>
      </div>
      <div className="picker-details">
        <div key={product.id} className="picker-words" aria-live="polite">
          <h3>{dish.title}</h3>
          <p>{dish.description}</p>
        </div>
        <div className="picker-buy">
          <p className="picker-price">{dish.isOffer && <del>{formatPrice(dish.originalPrice)}</del>}<span>{formatPrice(dish.price)}</span></p>
          <DishActions key={product.id} product={product} onAdd={() => flyToCart(row.current?.querySelector('.is-front > .plate'))} />
        </div>
        <a className="picker-more" href={`#category-${category.id}`} onClick={() => onSelect(category.id)}>شوف كل قسم {category.name}</a>
      </div>
    </section>
  );
}
