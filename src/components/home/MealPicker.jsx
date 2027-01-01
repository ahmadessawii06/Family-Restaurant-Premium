import { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMenu } from '../../context/MenuContext';
import { useCart } from '../../context/CartContext';
import { formatCategoryCount, formatPrice } from '../../utils/format';
import { categoryPlates, stepsFromFront } from '../../utils/picks';
import FoodIcon from '../ui/FoodIcon';
import Plate from '../ui/Plate';
import PickerDishes from './PickerDishes';
import '../../styles/picker.css';

/** «شو جاي على بالك؟»: on computers, the category plates in a row to swipe through. A tap on any plate goes to its category. */
export default function MealPicker({ onSelect }) {
  const { categories, products } = useMenu();
  const { activeOffers } = useCart();
  const [turn, setTurn] = useState(0);
  const [dragging, setDragging] = useState(false);
  const row = useRef();
  const drag = useRef(null);
  const suppressClick = useRef(false);
  const picks = useMemo(() => categoryPlates(categories, products, activeOffers), [categories, products, activeOffers]);
  if (!picks.length) return null;

  const front = ((turn % picks.length) + picks.length) % picks.length;
  const current = picks[front];
  const dishes = products.filter((product) => product.categoryId === current.id && product.isAvailable).slice(0, 3);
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
  function choose(index) {
    onSelect(picks[index].id);
    move(stepsFromFront(index, front, picks.length));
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
    <section id="meal-picker" tabIndex={-1} className="picker" aria-labelledby="picker-title">
      <h2 id="picker-title">شو جاي على بالك؟</h2>
      <div className="picker-stage" role="group" aria-label="تنقّل بين الأقسام بسهمي لوحة المفاتيح" onKeyDown={onKeyDown}>
        <button className="picker-arrow picker-arrow--back" type="button" aria-label="القسم السابق" onClick={() => move(-1)}><ChevronRight size={28} strokeWidth={2.6} aria-hidden="true" /></button>
        {/* The arrows and the text below do the same job, so assistive tech skips the pictures. */}
        <div
          ref={row} className={`picker-row${dragging ? ' is-dragging' : ''}`} aria-hidden="true"
          onPointerDown={start} onPointerMove={follow} onPointerUp={end} onPointerCancel={end} onClickCapture={swallowDragClick}
        >
          {picks.map((pick, index) => {
            const away = stepsFromFront(index, front, picks.length);
            return (
              <a
                key={pick.id} href={`#category-${pick.id}`} tabIndex={-1} draggable="false" onClick={() => choose(index)}
                className={`picker-meal${away === 0 ? ' is-front' : ''}`} style={{ '--away': away, '--far': Math.abs(away) }}
              >
                <Plate src={pick.image} eager fallback={<FoodIcon name={pick.icon} />} />
                <span className="picker-caption">{pick.name}</span>
              </a>
            );
          })}
        </div>
        <button className="picker-arrow picker-arrow--next" type="button" aria-label="القسم التالي" onClick={() => move(1)}><ChevronLeft size={28} strokeWidth={2.6} aria-hidden="true" /></button>
      </div>
      <div className="picker-details">
        <div key={current.id} className="picker-words" aria-live="polite">
          <h3><a href={`#category-${current.id}`} aria-label={`تصفّح قسم ${current.name}`} onClick={() => onSelect(current.id)}>{current.name}</a></h3>
          <p className="picker-meta"><span>{formatCategoryCount(current.count)}</span><span>تبدأ من <bdi dir="rtl">{formatPrice(current.from)}</bdi></span></p>
          <a className="picker-all" href={`#category-${current.id}`} tabIndex={-1} aria-hidden="true" onClick={() => onSelect(current.id)}>شوف القسم كله<ChevronLeft size={20} strokeWidth={2.8} /></a>
        </div>
        <PickerDishes key={`dishes-${current.id}`} dishes={dishes} />
        <p className="picker-hint" aria-hidden="true">اكبس على الصحن لتنتقل للقسم</p>
      </div>
    </section>
  );
}
