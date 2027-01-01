export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

let stopGlide = () => {};
/** Ends a glide on its way, for example when the page changes. */
export const cancelGlide = () => stopGlide();

let shortcut = null;
/** Lets a long scene be skipped: `skip(target)` may move the page closer first, and returns what to do when the glide ends. */
export function onGlide(skip) {
  shortcut = skip;
  return () => { if (shortcut === skip) shortcut = null; };
}

/**
 * Scrolls gently to an element, or to a height on the page. Long ways take a little longer, and the
 * visitor's own scrolling always wins.
 */
export function glideTo(target) {
  stopGlide();
  const place = () => {
    const limit = document.documentElement.scrollHeight - window.innerHeight;
    const top = typeof target === 'number' ? target : target.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(target).scrollMarginTop) || 0);
    return Math.max(0, Math.min(limit, top));
  };
  const go = (top) => window.scrollTo({ top, behavior: 'instant' });
  if (prefersReducedMotion()) { go(place()); return; }

  const finish = shortcut?.(target);
  const from = window.scrollY;
  const duration = Math.min(1900, 650 + Math.abs(place() - from) * 0.18);
  const interruptions = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  let frame;
  let last;
  let elapsed = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    interruptions.forEach((type) => window.removeEventListener(type, stop));
    stopGlide = () => {};
    finish?.();
  };
  function step(now) {
    // A slow frame holds the glide back for a moment instead of making it jump ahead.
    elapsed += Math.min(32, now - (last ?? now));
    last = now;
    if (typeof target !== 'number' && !target.isConnected) { stop(); return; }
    const t = Math.min(1, elapsed / duration);
    const eased = (1 - Math.cos(Math.PI * t)) / 2;
    // The goal is measured every time, because pictures loading on the way can move it.
    go(from + (place() - from) * eased);
    if (t < 1) frame = requestAnimationFrame(step);
    else stop();
  }
  interruptions.forEach((type) => window.addEventListener(type, stop, { passive: true }));
  frame = requestAnimationFrame(step);
  stopGlide = stop;
}

export function scrollToTop() {
  glideTo(0);
}

/** Makes links to a category glide. The browser still follows the link, so the address and keyboard focus stay right. */
export function glideOnCategoryLinks(event) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const id = event.target.closest?.('a[href*="#category-"]')?.hash.slice(1);
  if (!id) return;
  requestAnimationFrame(() => {
    const section = document.getElementById(id);
    if (section) glideTo(section);
  });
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
