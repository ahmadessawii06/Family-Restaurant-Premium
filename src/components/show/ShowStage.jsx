import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import Header from '../layout/Header';
import '../../styles/show.css';

const base = `${import.meta.env.BASE_URL}images/show/`;

/** The scroll-driven opening, made of the restaurant's own photos. The words are ordinary HTML, so they stay readable and selectable. */
export default function ShowStage({ onFail }) {
  const track = useRef();
  const stage = useRef();
  const back = useRef();
  const front = useRef();
  const [scene, setScene] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let show;
    // three.js is large, so it is only downloaded here.
    import('./scene.js')
      .then(({ startShow }) => (cancelled ? null : startShow({
        back: back.current, front: front.current, stage: stage.current, track: track.current, base, onScene: setScene, onLost: onFail,
      })))
      .then((controls) => {
        if (!controls) return;
        if (cancelled) { controls.dispose(); return; }
        show = controls;
        setReady(true);
      })
      .catch(() => { if (!cancelled) onFail(); });
    return () => {
      cancelled = true;
      show?.dispose();
    };
  }, [onFail]);

  function goToMenu(event) {
    event.preventDefault();
    const menu = document.getElementById('main-content');
    menu.scrollIntoView({ behavior: 'instant' });
    menu.focus({ preventScroll: true });
  }
  function scrollOn() {
    window.scrollBy({ top: window.innerHeight * 1.7, behavior: 'smooth' });
  }
  const words = (index) => `show-words show-words--${index}${scene === index ? ' is-on' : ''}`;
  const hinting = ready && scene === 0;

  return (
    <section ref={track} className="show" aria-labelledby="show-title">
      <div ref={stage} className={`show-stage${ready ? ' is-ready' : ''}`} data-scene={scene}>
        <canvas ref={back} aria-hidden="true" />
        <h1 id="show-title" className={words(0)}><span>صحتين</span>{' '}<span>وعافية</span></h1>
        <canvas ref={front} className="show-front" aria-hidden="true" />
        <Header />
        <div className={words(1)}>
          <h2>قرمشة بكل لقمة</h2>
          <p>بروست وكريسبي وجنحان، ومعها الخبز والسلطات والصوصات.</p>
        </div>
        <div className={words(2)}>
          <h2>غمّس وكمّل</h2>
          <p>بطاطا ذهبية، والكتشب جنبها.</p>
        </div>
        <div className={words(3)}>
          <h2>والكولا جنبها</h2>
          <p>باردة، وبتكمّل كل وجبة.</p>
        </div>
        <div className={words(4)}>
          <h2>السفرة جاهزة</h2>
        </div>
        <a className="show-order" href="#main-content" onClick={goToMenu}>اطلب الآن</a>
        <button type="button" className={`show-hint${hinting ? ' is-on' : ''}`} tabIndex={hinting ? undefined : -1} onClick={scrollOn}>اعمل سكرول لتحت<ChevronDown size={26} strokeWidth={3} aria-hidden="true" /></button>
      </div>
    </section>
  );
}
