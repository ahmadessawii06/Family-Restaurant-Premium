import { useEffect, useMemo, useRef, useState } from 'react';
import { useMenu } from '../../context/MenuContext';
import { useCart } from '../../context/CartContext';
import { formatCategoryCount, formatPrice } from '../../utils/format';
import { getDishView } from '../../utils/offers';
import FoodIcon from '../ui/FoodIcon';
import Plate from '../ui/Plate';

const MAX_PLATES = 8;
const mod = (value, size) => ((value % size) + size) % size;

/** A lazy Susan: it spins once on arrival, then drag it or tap any plate to jump to that category. */
export default function TurningTable({ onSelect, afterShow = false }) {
  const { categories, products, loading } = useMenu();
  const { activeOffers } = useCart();
  const [turn, setTurn] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [waiting, setWaiting] = useState(afterShow);
  const stage = useRef();
  const wheel = useRef();
  const drag = useRef(null);
  const suppressClick = useRef(false);

  const dishes = useMemo(() => categories.map((category) => {
    const available = products.filter((product) => product.categoryId === category.id && product.isAvailable);
    return { ...category, count: available.length, from: Math.min(...available.map((product) => getDishView(product, activeOffers).price)) };
  }).filter((category) => category.count).slice(0, MAX_PLATES), [categories, products, activeOffers]);

  // A short menu repeats around the rim so the table always looks set.
  const slots = useMemo(() => {
    if (!dishes.length) return Array.from({ length: 6 }, () => null);
    const repeat = dishes.length >= 5 ? 1 : Math.ceil(6 / dishes.length);
    return Array.from({ length: dishes.length * repeat }, (_, index) => dishes[index % dishes.length]);
  }, [dishes]);
  const step = 360 / slots.length;
  const frontSlot = mod(turn, slots.length);
  const current = slots[frontSlot];

  // Below the 3D opening, hold the welcome spin until the table scrolls into view.
  useEffect(() => {
    if (!waiting) return undefined;
    const watcher = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setWaiting(false); }, { threshold: 0.35 });
    watcher.observe(stage.current);
    return () => watcher.disconnect();
  }, [waiting]);

  function start(event) {
    if (!dishes.length || (event.pointerType === 'mouse' && event.button !== 0)) return;
    suppressClick.current = false;
    drag.current = { id: event.pointerId, x: event.clientX, lastX: event.clientX, lastTime: event.timeStamp, speed: 0, degrees: 0, active: false };
  }
  function move(event) {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    const distance = event.clientX - state.x;
    if (!state.active) {
      if (Math.abs(distance) < 8) return;
      state.active = true;
      suppressClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    }
    const elapsed = event.timeStamp - state.lastTime;
    if (elapsed > 0) state.speed = (event.clientX - state.lastX) / elapsed;
    state.lastX = event.clientX;
    state.lastTime = event.timeStamp;
    state.degrees = distance * 360 / (Math.PI * wheel.current.offsetWidth * 0.8);
    wheel.current.style.setProperty('--drag', `${state.degrees}deg`);
  }
  function end(event) {
    const state = drag.current;
    drag.current = null;
    if (!state?.active) return;
    wheel.current.style.setProperty('--drag', '0deg');
    setDragging(false);
    if (event.type === 'pointercancel') return;
    const flick = Math.abs(state.speed) > 0.35 ? Math.sign(state.speed) * step * 0.5 : 0;
    const steps = Math.round((state.degrees + flick) / step);
    if (steps) setTurn((value) => value + steps);
  }
  function onKeyDown(event) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    setTurn((value) => value + (event.key === 'ArrowLeft' ? 1 : -1));
  }
  function choose(slot) {
    onSelect(slots[slot].id);
    let distance = mod(slot - frontSlot, slots.length);
    if (distance > slots.length / 2) distance -= slots.length;
    setTurn((value) => value + distance);
  }
  function swallowDragClick(event) {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <section className="table-hero" aria-labelledby="hero-title">
      {afterShow ? <h2 id="hero-title" className="table-title"><span>شو</span>{' '}<span>عبالك؟</span></h2> : <h1 id="hero-title" className="table-title"><span>صحتين</span>{' '}<span>وعافية</span></h1>}
      <div
        ref={stage}
        className={`table-stage${dragging ? ' is-dragging' : ''}${loading ? ' is-loading' : ''}${afterShow && waiting ? ' is-waiting' : ''}${slots.length > 6 ? ' is-full' : ''}`}
        onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
        onClickCapture={swallowDragClick}
      >
        {/* The plates duplicate the category name's link and the category bar, so assistive tech skips them. */}
        <div className="table-intro" aria-hidden="true">
          <div ref={wheel} className="table-wheel" style={{ '--angle': `${turn * step}deg` }}>
            {slots.map((dish, index) => (
              <div key={index} className={`table-slot${index === frontSlot ? ' is-front' : ''}`} style={{ '--slot': `${-index * step}deg` }}>
                {dish ? <a href={`#category-${dish.id}`} tabIndex={-1} draggable="false" onClick={() => choose(index)}><Plate src={dish.image} eager fallback={<FoodIcon name={dish.icon} />} /></a> : <Plate />}
              </div>
            ))}
          </div>
        </div>
        {current && <div className="table-label" role="group" aria-label="لفّ السفرة بسهمي لوحة المفاتيح واختر القسم" onKeyDown={onKeyDown}>
          <div aria-live="polite">
            <p className="table-name"><a href={`#category-${current.id}`} draggable="false" aria-label={`تصفّح قسم ${current.name}`} onClick={() => onSelect(current.id)}><span key={current.id}>{current.name}</span></a></p>
            <p className="table-meta"><span>{formatCategoryCount(current.count)}</span><span>تبدأ من <bdi dir="rtl">{formatPrice(current.from)}</bdi></span></p>
          </div>
          <p className="table-hint" aria-hidden="true">لفّ السفرة، أو اكبس على الصحن</p>
        </div>}
      </div>
    </section>
  );
}
