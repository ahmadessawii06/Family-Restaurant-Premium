import { useEffect, useRef } from 'react';
import { BUCKET } from '../../utils/builder';
import { buzz, prefersReducedMotion } from '../../utils/motion';
import SafeImage from '../ui/SafeImage';

const COLORS = ['#d42a1a', '#1a1e5a', '#ffffff', '#ff8a1f'];
const CONFETTI = 26;
// Where each piece comes to rest, in bucket widths from the middle of the mouth, and how far it has turned.
const HEAP = [[-0.17, 0.2, -38], [0.16, 0.22, 52], [0, 0.14, 8], [-0.2, 0.05, 64], [0.19, 0.06, -46], [0, 0, 20], [-0.12, -0.03, -14], [0.13, -0.02, 12], [0, 0.05, -6], [-0.2, 0.02, 10], [0.2, 0.02, -8], [0.02, -0.05, 4]];
const GAP = 72;

/** The order is packed: pieces drop into the restaurant's bucket, the lid shuts, and the bucket leaves for the cart. */
export default function Packing({ pieces, onDone }) {
  const root = useRef();
  const done = useRef(onDone);
  const skip = useRef();
  useEffect(() => { done.current = onDone; }, [onDone]);

  useEffect(() => {
    const scene = root.current;
    const find = (name) => scene.querySelector(name);
    const running = [];
    let over = false;
    const leave = () => { if (!over) { over = true; done.current(); } };
    skip.current = leave;
    if (prefersReducedMotion() || !scene.animate) {
      scene.classList.add('is-still');
      const wait = setTimeout(leave, 1100);
      return () => { over = true; clearTimeout(wait); };
    }
    const play = (element, frames, options) => {
      const animation = element.animate(frames, { fill: 'both', ...options });
      running.push(animation);
      return animation;
    };
    const bucket = find('.packing-bucket');
    const body = find('.packing-body');
    const width = bucket.offsetWidth;
    const drop = window.innerHeight * 0.75;
    play(scene, [{ clipPath: 'circle(0% at 50% 92%)' }, { clipPath: 'circle(125% at 50% 92%)' }], { duration: 480, easing: 'cubic-bezier(.5,0,.2,1)' });
    play(bucket, [
      { transform: `translateY(${drop}px) rotate(-9deg)`, easing: 'cubic-bezier(.16,1,.3,1)' },
      { transform: 'translateY(-16px) rotate(2deg)', offset: 0.72, easing: 'ease-in-out' },
      { transform: 'none' },
    ], { duration: 620, delay: 130 });

    const fall = 560;
    [...scene.querySelectorAll('.packing-piece')].forEach((piece, i) => {
      const [x, y, turn] = HEAP[i];
      const from = (i % 2 ? 1 : -1) * (0.15 + (i % 3) * 0.16);
      play(piece, [
        { transform: `translate(${from * width}px, ${-drop}px) rotate(${turn - 260 * Math.sign(from)}deg)`, easing: 'cubic-bezier(.45,0,.85,.6)' },
        { transform: `translate(${x * width}px, ${(y + 0.05) * width}px) rotate(${turn}deg)`, offset: 0.78, easing: 'ease-out' },
        { transform: `translate(${x * width}px, ${(y - 0.03) * width}px) rotate(${turn - 6}deg)`, offset: 0.89, easing: 'ease-in' },
        { transform: `translate(${x * width}px, ${y * width}px) rotate(${turn}deg)` },
      ], { duration: fall, delay: 520 + i * GAP });
    });
    // The bucket gives a little under each piece.
    const landed = 520 + fall * 0.78;
    const filled = landed + pieces.length * GAP;
    play(body, [{ transform: 'none' }, { transform: 'scale(1.025,.975)' }, { transform: 'none' }], { duration: GAP * 2, delay: landed, iterations: Math.ceil(pieces.length / 2), fill: 'none' });

    const shut = filled + 330;
    play(find('.packing-heap'), [{ transform: 'none' }, { transform: `translateY(${width * 0.3}px)` }], { duration: 110, delay: shut - 60, easing: 'ease-in' });
    play(find('.packing-lid'), [
      { transform: `translate(${width * 0.5}px, ${-drop}px) rotate(38deg)`, easing: 'cubic-bezier(.5,0,.9,.7)' },
      { transform: 'none' },
    ], { duration: 400, delay: shut - 400 });
    play(body, [
      { transform: 'none' }, { transform: 'scale(1.09,.88)', offset: 0.22 }, { transform: 'scale(.95,1.07)', offset: 0.5 }, { transform: 'scale(1.02,.985)', offset: 0.75 }, { transform: 'none' },
    ], { duration: 460, delay: shut, fill: 'none', easing: 'ease-out' });
    [...scene.querySelectorAll('.packing-confetti i')].forEach((bit, i) => {
      const angle = Math.PI * (1.06 + (i / (CONFETTI - 1)) * 0.88);
      const far = width * (0.65 + ((i * 7) % 5) * 0.14);
      const x = Math.cos(angle) * far;
      const y = Math.sin(angle) * far;
      play(bit, [
        { transform: 'translate(0,0) rotate(0) scale(.3)', opacity: 1, easing: 'cubic-bezier(.1,.8,.3,1)' },
        { transform: `translate(${x}px, ${y}px) rotate(${i * 50}deg) scale(1)`, opacity: 1, offset: 0.4, easing: 'cubic-bezier(.5,0,.8,.6)' },
        { transform: `translate(${x * 1.25}px, ${y + width * 1.1}px) rotate(${i * 130}deg) scale(.9)`, opacity: 0 },
      ], { duration: 1250, delay: shut, fill: 'forwards' });
    });
    play(find('.packing-words'), [{ opacity: 0, transform: 'translateY(24px) scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: shut + 40, easing: 'cubic-bezier(.34,1.56,.64,1)' });
    const thud = setTimeout(() => buzz(28), shut);

    const away = setTimeout(() => {
      const cart = (document.querySelector('.cart-summary-plates') || document.querySelector('.header-cart'))?.getBoundingClientRect();
      const box = bucket.getBoundingClientRect();
      const x = cart ? cart.left + cart.width / 2 - box.left - box.width / 2 : 0;
      const y = cart ? Math.min(cart.top + cart.height / 2, window.innerHeight - 40) - box.top - box.height / 2 : drop;
      // The page comes back into view behind the bucket while it flies.
      scene.classList.add('is-leaving');
      play(find('.packing-backdrop'), [{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' });
      play(find('.packing-words'), [{ opacity: 1 }, { opacity: 0 }], { duration: 160 });
      play(bucket, [
        { transform: 'none', easing: 'cubic-bezier(.3,0,.3,1)' },
        { transform: `translate(${x * 0.1}px, -52px) scale(1.03) rotate(-5deg)`, offset: 0.32, easing: 'cubic-bezier(.55,0,.9,.6)' },
        { transform: `translate(${x}px, ${y}px) scale(.12) rotate(14deg)` },
      ], { duration: 640 }).onfinish = leave;
    }, shut + 850);

    return () => {
      over = true;
      clearTimeout(thud);
      clearTimeout(away);
      running.forEach((animation) => animation.cancel());
    };
  }, [pieces]);

  return (
    <div ref={root} className="packing" onClick={() => skip.current?.()}>
      <div className="packing-backdrop" />
      <p className="packing-words" role="status">صحتين وعافية!</p>
      <div className="packing-bucket" aria-hidden="true">
        <div className="packing-body">
          <SafeImage src={BUCKET.back} className="packing-layer" />
          <div className="packing-inside"><div className="packing-heap">
            {pieces.map((piece, i) => <span key={i} className={`packing-piece${piece.plate ? ' is-plate' : ''}`} style={{ '--size': piece.tall ? piece.size * 1.35 : piece.size }}><SafeImage src={piece.src} /></span>)}
          </div></div>
          <SafeImage src={BUCKET.front} className="packing-layer" />
          <SafeImage src={BUCKET.lid} className="packing-layer packing-lid" />
        </div>
        <div className="packing-confetti">{Array.from({ length: CONFETTI }, (_, i) => <i key={i} style={{ background: COLORS[i % COLORS.length] }} />)}</div>
      </div>
    </div>
  );
}
