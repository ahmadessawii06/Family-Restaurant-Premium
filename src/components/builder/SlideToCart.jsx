import { useRef, useState } from 'react';
import { ChevronLeft, ShoppingBag } from 'lucide-react';

const COMMIT = 0.62;

/** Slide the bag across to order. A plain tap, or Enter, sends it across by itself. */
export default function SlideToCart({ label, onDone, disabled = false }) {
  const track = useRef();
  const drag = useRef(null);
  const suppressClick = useRef(false);
  const [state, setState] = useState('idle');

  const reach = () => track.current.clientWidth - track.current.querySelector('.slide-knob').offsetWidth - 12;
  const slide = (distance) => track.current.style.setProperty('--slid', `${distance}px`);
  function finish() {
    setState('sent');
    slide(reach());
    onDone();
  }
  function start(event) {
    suppressClick.current = false;
    if (disabled || state === 'sent' || (event.pointerType === 'mouse' && event.button !== 0)) return;
    drag.current = { id: event.pointerId, x: event.clientX, distance: 0, active: false };
  }
  function follow(event) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    // The bag starts on the right and is pulled to the left.
    current.distance = Math.max(0, Math.min(reach(), current.x - event.clientX));
    if (!current.active) {
      if (Math.abs(current.x - event.clientX) < 6) return;
      current.active = true;
      suppressClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setState('dragging');
    }
    slide(current.distance);
  }
  function end(event) {
    const current = drag.current;
    drag.current = null;
    if (!current?.active) return;
    if (event.type !== 'pointercancel' && current.distance > reach() * COMMIT) { finish(); return; }
    setState('idle');
    slide(0);
  }
  function click() {
    if (suppressClick.current) { suppressClick.current = false; return; }
    if (state !== 'sent') finish();
  }

  return (
    <button
      ref={track} type="button" className={`slide is-${state}`} disabled={disabled} aria-label={`اسحب للسلة، ${label}`}
      onPointerDown={start} onPointerMove={follow} onPointerUp={end} onPointerCancel={end} onClick={click}
    >
      <span className="slide-trail" />
      <span className="slide-label">{disabled ? 'غير متوفر حاليًا' : 'اسحب للسلة'}</span>
      {!disabled && <span className="slide-arrows" aria-hidden="true">{[0, 1, 2].map((i) => <ChevronLeft key={i} size={20} strokeWidth={3} />)}</span>}
      <span className="slide-knob"><ShoppingBag size={24} strokeWidth={2.4} aria-hidden="true" /></span>
    </button>
  );
}
