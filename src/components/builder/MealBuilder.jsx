import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Flame, Minus, ShoppingBag, X } from 'lucide-react';
import { Link } from 'react-router';
import { useCart } from '../../context/CartContext';
import { useMenu } from '../../context/MenuContext';
import { BUCKET, arrange, getBuildTotal, getCutout, getExtras, getPieces, isExtra } from '../../utils/builder';
import { MAX_QUANTITY } from '../../utils/cart';
import { formatPrice } from '../../utils/format';
import { withBase } from '../../utils/images';
import { buzz, prefersReducedMotion } from '../../utils/motion';
import { getDishView } from '../../utils/offers';
import { stepsFromFront } from '../../utils/picks';
import QuantitySelector from '../products/QuantitySelector';
import Plate from '../ui/Plate';
import SafeImage from '../ui/SafeImage';
import Packing from './Packing';
import SlideToCart from './SlideToCart';
import '../../styles/builder.css';

const LEAVE = 260;
const shortName = (name) => name.replace(/^علبة /, '');

/** A dish, full screen: swipe to the next one, drop extras around its plate, then slide it all into the cart. */
export default function MealBuilder({ product, onSwap, onClose: leave }) {
  const { products, categories } = useMenu();
  const { activeOffers, addItems, count } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState([]);
  const [packing, setPacking] = useState(null);
  const [dragging, setDragging] = useState(false);
  const dialog = useRef();
  const wheel = useRef();
  const table = useRef();
  const drag = useRef(null);
  const nextKey = useRef(0);
  const timers = useRef(new Set());
  const closed = useRef(false);

  const dish = getDishView(product, activeOffers);
  const category = categories.find((entry) => entry.id === product.categoryId);
  const siblings = useMemo(() => products.filter((entry) => entry.categoryId === product.categoryId && (entry.isAvailable || entry.id === product.id)), [products, product]);
  const extras = useMemo(() => (isExtra(product, categories) ? [] : getExtras(products, categories)), [product, products, categories]);
  const front = siblings.findIndex((entry) => entry.id === product.id);
  const chosen = added.filter((unit) => !unit.leaving);
  const priceOf = (entry) => getDishView(entry, activeOffers).price;
  const total = getBuildTotal(dish.price, quantity, chosen.map((unit) => ({ price: priceOf(unit.product) })));
  const standing = arrange(added);

  // A layout effect closes the dialog before React removes it, so focus returns to the dish that opened it.
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    const pending = timers.current;
    // Ready before they are needed, so the packing never starts on empty pictures.
    for (const src of Object.values(BUCKET)) new Image().src = withBase(src);
    return () => pending.forEach(clearTimeout);
  }, []);
  useEffect(() => {
    for (const { src } of getPieces(product, categories, [])) new Image().src = withBase(src);
  }, [product, categories]);

  // Closing goes one page back, so it must only ever happen once.
  function onClose() {
    if (closed.current) return;
    closed.current = true;
    leave();
  }
  function later(task, delay) {
    const timer = setTimeout(() => { timers.current.delete(timer); task(); }, delay);
    timers.current.add(timer);
  }
  function move(steps) {
    if (siblings.length > 1) onSwap(siblings[(((front + steps) % siblings.length) + siblings.length) % siblings.length].id);
  }
  function addExtra(extra) {
    if (chosen.filter((unit) => unit.product.id === extra.id).length >= MAX_QUANTITY) return;
    nextKey.current += 1;
    setAdded((units) => [...units, { key: nextKey.current, product: extra, cutout: getCutout(extra) }]);
    if (prefersReducedMotion()) return;
    // The plate feels it land.
    later(() => {
      buzz(10);
      table.current?.animate?.([{ transform: 'none' }, { transform: 'translateY(5px) rotate(.5deg)' }, { transform: 'translateY(-2px)' }, { transform: 'none' }], { duration: 240 });
    }, 330);
  }
  function removeExtra(extra) {
    const last = chosen.findLast((unit) => unit.product.id === extra.id);
    if (!last) return;
    setAdded((units) => units.map((unit) => (unit.key === last.key ? { ...unit, leaving: true } : unit)));
    later(() => setAdded((units) => units.filter((unit) => unit.key !== last.key)), LEAVE);
  }
  function order() {
    // Into the cart first. What follows is only for show, and can be skipped.
    const counts = new Map();
    for (const unit of chosen) counts.set(unit.product.id, (counts.get(unit.product.id) || 0) + 1);
    addItems([{ productId: product.id, quantity }, ...[...counts].map(([productId, amount]) => ({ productId, quantity: amount }))]);
    const pieces = getPieces(product, categories, chosen.map((unit) => unit.product), quantity);
    later(() => setPacking(pieces), prefersReducedMotion() ? 0 : 200);
  }

  function start(event) {
    if (siblings.length < 2 || (event.pointerType === 'mouse' && event.button !== 0)) return;
    drag.current = { id: event.pointerId, x: event.clientX, distance: 0, active: false };
  }
  function follow(event) {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    state.distance = event.clientX - state.x;
    if (!state.active) {
      if (Math.abs(state.distance) < 8) return;
      state.active = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    }
    wheel.current.style.setProperty('--drag', state.distance);
  }
  function end(event) {
    const state = drag.current;
    drag.current = null;
    if (!state?.active) return;
    wheel.current.style.setProperty('--drag', 0);
    setDragging(false);
    // The next dish waits on the left, so pulling to the right brings it in.
    if (event.type !== 'pointercancel' && Math.abs(state.distance) > 40) move(Math.sign(state.distance));
  }
  function onKeyDown(event) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? 1 : -1);
  }

  return (
    <dialog
      ref={dialog} className={`builder${packing ? ' is-packing' : ''}`} aria-labelledby="dish-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === dialog.current) onClose(); }}
    >
      <div className="builder-sheet" inert={!!packing}>
        <div className="builder-stage">
          <div className="builder-bar">
            <button className="builder-round" type="button" aria-label="إغلاق التفاصيل" onClick={onClose}><X size={24} aria-hidden="true" /></button>
            <span className="builder-category">{category?.name}</span>
            <Link className="builder-round" to="/cart" aria-label={count ? `السلة، فيها ${count}` : 'السلة'}><ShoppingBag size={22} aria-hidden="true" />{count > 0 && <span key={count} className="builder-count">{count}</span>}</Link>
          </div>
          <div
            className={`builder-table${dragging ? ' is-dragging' : ''}${standing.length ? ' is-laid' : ''}`}
            onPointerDown={start} onPointerMove={follow} onPointerUp={end} onPointerCancel={end}
          >
            <div ref={table} className="builder-set">
              <div ref={wheel} className="builder-wheel">
                {siblings.map((entry, index) => {
                  const away = stepsFromFront(index, front, siblings.length);
                  if (Math.abs(away) > 2) return null;
                  return <div key={entry.id} className={`builder-dish${away === 0 ? ' is-front' : ''}`} style={{ '--away': away }}>
                    <Plate src={getDishView(entry, activeOffers).image} alt={away === 0 ? product.name : ''} eager />
                  </div>;
                })}
              </div>
              {standing.map(({ key, cutout, x, y, leaving }) => <span
                key={key} className={`builder-extra${leaving ? ' is-leaving' : ''}`} style={{ '--x': x, '--y': y, '--size': cutout.size, zIndex: Math.round(y * 100) }} aria-hidden="true"
              ><span className={cutout.plate ? 'is-plate' : ''}><SafeImage src={cutout.src} draggable="false" /></span></span>)}
            </div>
            <p className={`builder-hint${standing.length ? ' is-off' : ''}`}>{[siblings.length > 1 && 'اسحب الصحن لتبدّل الصنف', extras.length > 0 && 'وزيد عليها اللي بتحبه'].filter(Boolean).join('، ').replace(/^و/, '')}</p>
          </div>
        </div>

        <div className="builder-panel">
          <div className="builder-head" role="group" aria-label="تنقّل بين الوجبات بسهمي لوحة المفاتيح" onKeyDown={onKeyDown}>
            {siblings.length > 1 && <button className="builder-step" type="button" aria-label="الوجبة السابقة" onClick={() => move(-1)}><ChevronRight size={24} strokeWidth={2.6} aria-hidden="true" /></button>}
            <div key={product.id} className="builder-words" aria-live="polite">
              {(dish.badge || product.isSpicy) && <div className="product-tags">
                {dish.badge && <span className={`product-badge ${dish.isOffer ? 'product-badge--offer' : ''}`}>{dish.badge}</span>}
                {product.isSpicy && <span className="spicy-badge"><Flame size={14} aria-hidden="true" />حار</span>}
              </div>}
              <h2 id="dish-title">{dish.title}</h2>
              {dish.description && <p>{dish.description}</p>}
            </div>
            {siblings.length > 1 && <button className="builder-step" type="button" aria-label="الوجبة التالية" onClick={() => move(1)}><ChevronLeft size={24} strokeWidth={2.6} aria-hidden="true" /></button>}
          </div>

          {extras.length > 0 && <div className="builder-extras" role="group" aria-label="زيد على وجبتك">
            {extras.map((extra) => {
              const amount = chosen.filter((unit) => unit.product.id === extra.id).length;
              const cutout = getCutout(extra);
              return <div key={extra.id} className={`builder-chip${amount ? ' is-on' : ''}`}>
                <button type="button" className="builder-add" aria-label={`زيد ${extra.name}، ${formatPrice(priceOf(extra))}`} onClick={() => addExtra(extra)}>
                  <span className={`builder-coin${cutout.tall ? ' is-tall' : ''}${cutout.plate ? ' is-plate' : ''}`}><SafeImage src={cutout.src} draggable="false" /></span>
                  <span className="builder-chip-name">{shortName(extra.name)}</span>
                  <bdi dir="rtl">{formatPrice(priceOf(extra))}</bdi>
                </button>
                {amount > 0 && <>
                  <output key={amount} className="builder-amount" aria-label={`عدد ${extra.name}`}>{amount}</output>
                  <button type="button" className="builder-less" aria-label={`شيل ${extra.name}`} onClick={() => removeExtra(extra)}><span><Minus size={16} strokeWidth={3.2} aria-hidden="true" /></span></button>
                </>}
              </div>;
            })}
          </div>}

          <div className="builder-buy">
            <div className="builder-sum">
              <div className="product-price">{dish.isOffer && <del>{formatPrice(dish.originalPrice)}</del>}<span key={total} aria-live="polite">{formatPrice(total)}</span></div>
              <QuantitySelector name={product.name} quantity={quantity} min={1} onChange={(delta) => setQuantity((value) => Math.max(1, Math.min(MAX_QUANTITY, value + delta)))} canIncrease={product.isAvailable} />
            </div>
            <SlideToCart label={formatPrice(total)} disabled={!product.isAvailable} onDone={order} />
          </div>
        </div>
      </div>
      {packing && <Packing pieces={packing} onDone={onClose} />}
    </dialog>
  );
}
