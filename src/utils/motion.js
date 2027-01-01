export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** A light tap on phones that can feel it. */
export function buzz(duration) {
  if (!prefersReducedMotion()) navigator.vibrate?.(duration);
}

export function scrollToTop() {
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
}

/** Sends a copy of the plate to the cart. Purely decorative: it never delays or blocks the cart update. */
export function flyToCart(plate) {
  if (!plate?.animate || prefersReducedMotion()) return;
  const from = plate.getBoundingClientRect();
  // Two frames let the cart bar mount when this is the first dish.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const target = document.querySelector('.cart-summary-plates') || document.querySelector('.header-cart');
    if (!target) return;
    const to = target.getBoundingClientRect();
    const ghost = plate.cloneNode(true);
    ghost.setAttribute('aria-hidden', 'true');
    ghost.className = 'plate flying-plate';
    ghost.style.cssText = `--s:${from.width}px;left:${from.left}px;top:${from.top}px`;
    document.body.append(ghost);
    const x = to.left + to.width / 2 - from.left - from.width / 2;
    const y = Math.min(to.top + to.height / 2, window.innerHeight - 40) - from.top - from.height / 2;
    const flight = ghost.animate([
      { transform: 'translate(0, 0) scale(1) rotate(0deg)', easing: 'cubic-bezier(.2,.7,.4,1)' },
      { transform: `translate(${x * 0.35}px, ${Math.min(0, y * 0.35) - 70}px) scale(.82) rotate(-90deg)`, offset: 0.42, easing: 'cubic-bezier(.5,0,.8,.5)' },
      { transform: `translate(${x}px, ${y}px) scale(${48 / from.width}) rotate(-300deg)` },
    ], { duration: 680 });
    flight.onfinish = () => ghost.remove();
    flight.oncancel = () => ghost.remove();
  }));
}
