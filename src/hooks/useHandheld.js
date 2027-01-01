import { useSyncExternalStore } from 'react';
import { HANDHELD } from '../components/show/canShow';

function subscribe(onChange) {
  const query = window.matchMedia(HANDHELD);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** True on phones and tablets, and follows a window as it is resized or a tablet as it is turned. */
export default function useHandheld() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(HANDHELD).matches);
}
