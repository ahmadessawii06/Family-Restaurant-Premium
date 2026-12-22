import SafeImage from './SafeImage';

/** The enamel plate every dish is served on. A missing or broken image leaves an empty plate, or `fallback` on it. */
export default function Plate({ src, alt = '', className = '', eager = false, fallback = null, children }) {
  return (
    <span className={`plate ${className}`}>
      <SafeImage src={src} alt={alt} width="240" height="240" loading={eager ? 'eager' : 'lazy'} draggable="false" fallback={fallback} />
      {children}
    </span>
  );
}
