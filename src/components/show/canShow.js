import { prefersReducedMotion } from '../../utils/motion';

// Set once the visitor leaves the home page or skips ahead: coming back from the cart goes straight to the menu.
let finished = false;
export function finishShow() { finished = true; }

// Phones and tablets open on the turning table, which computers never show. Large tablets are as wide as a laptop, so touch tells them apart.
export const HANDHELD = '(max-width: 1023px), (max-height: 500px), (pointer: coarse)';

/** The show is only for visitors who arrive at the top of the home page on a computer that can draw it. */
export function canShow() {
  if (finished || prefersReducedMotion() || navigator.connection?.saveData) return false;
  if (window.matchMedia(HANDHELD).matches) return false;
  if (window.location.hash || new URLSearchParams(window.location.search).has('dish')) return false;
  try {
    const context = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!context;
  } catch {
    return false;
  }
}
