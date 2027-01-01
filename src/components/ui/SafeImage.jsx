import { useState } from 'react';
import { withBase } from '../../utils/images';

function LoadedImage({ fallback, ...props }) {
  const [failed, setFailed] = useState(false);
  return failed ? fallback : <img {...props} onError={() => setFailed(true)} />;
}

/**
 * Shows `fallback` when the image is missing or fails to load.
 * Keyed by src: every change starts clean, so A (fails) → B → A tries A again.
 */
export default function SafeImage({ src, alt = '', fallback = null, ...props }) {
  return src ? <LoadedImage key={src} src={withBase(src)} alt={alt} fallback={fallback} {...props} /> : fallback;
}
