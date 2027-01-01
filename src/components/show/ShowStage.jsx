import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import Header from '../layout/Header';
import { glideTo, onGlide } from '../../utils/motion';
import logo from '../../assets/logo.png';
import '../../styles/show.css';

const photos = `${import.meta.env.BASE_URL}images/menu/`;
const models = `${import.meta.env.BASE_URL}models/show/`;

/** The scroll-driven 3D opening. The words are ordinary HTML over the canvas, so they stay readable and selectable. */
export default function ShowStage({ onFail }) {
  const track = useRef();
  const stage = useRef();
  const canvas = useRef();
  const show = useRef(null);
  const [scene, setScene] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // three.js is large, so it is only downloaded here.
    import('./scene.js')
      .then(({ startShow }) => (cancelled ? null : startShow({
        canvas: canvas.current, stage: stage.current, track: track.current, logo, models,
        photos: {
          can: `${photos}kwkakwla330m.webp`,
          zero: `${photos}tshat-zyrw.webp`,
          bottles: `${photos}kwkakwla-ltr-wrba.webp`,
          cheddar: `${photos}albh-sws-jbnh-tshydr.webp`,
          chili: `${photos}albh-sws-swyt-tshyly.webp`,
        },
        onScene: setScene, onLost: onFail,
      })))
      .then((controls) => {
        if (!controls) return;
        if (cancelled) { controls.dispose(); return; }
        show.current = controls;
        setReady(true);
      })
      .catch(() => { if (!cancelled) onFail(); });
    return () => {
      cancelled = true;
      show.current?.dispose();
      show.current = null;
    };
  }, [onFail]);

  // Buttons that lead past the opening do not play it: the picture stands still and slides away.
  useEffect(() => onGlide((target) => {
    if (typeof target === 'number' || track.current.contains(target)) return undefined;
    const end = track.current.getBoundingClientRect().bottom - stage.current.offsetHeight;
    if (end <= 0) return undefined;
    show.current?.hold();
    window.scrollBy({ top: end, behavior: 'instant' });
    return () => show.current?.release();
  }), []);

  function goToPicker(event) {
    event.preventDefault();
    // The picker waits for the menu to load; until then the menu itself is the next best place.
    const target = document.getElementById('meal-picker') || document.getElementById('main-content');
    glideTo(target);
    target.focus({ preventScroll: true });
  }
  function scrollOn() {
    glideTo(window.scrollY + window.innerHeight * 1.5);
  }
  const words = (index) => `show-words show-words--${index}${scene === index ? ' is-on' : ''}`;

  return (
    <section ref={track} className="show" aria-labelledby="show-title">
      <div ref={stage} className={`show-stage${ready ? ' is-ready' : ''}`} data-scene={scene}>
        <canvas ref={canvas} aria-hidden="true" />
        <Header />
        <h1 id="show-title" className={words(0)}><span>صحتين</span>{' '}<span>وعافية</span></h1>
        <div className={words(1)}>
          <h2>قرمشة بكل لقمة</h2>
          <p>بروست وكريسبي وجنحان، ومعها الخبز والسلطات والصوصات.</p>
        </div>
        <div className={words(2)}>
          <h2>غمّس وكمّل</h2>
          <p>باربكيو وتشيدر وتشيلي، والمشروب البارد جنبها.</p>
        </div>
        <div className={words(3)}>
          <h2>لفّ السطل بإيدك</h2>
          <p>اسحبه يمين أو شمال، وهزّه لتنطّ القطع.</p>
          <button type="button" className="show-shake" tabIndex={scene === 3 ? undefined : -1} onClick={() => show.current?.shake()}>هزّ السطل</button>
        </div>
        <div className={words(4)}>
          <h2>السفرة جاهزة</h2>
        </div>
        <a className="show-order" href="#meal-picker" onClick={goToPicker}>اطلب الآن</a>
        <button type="button" className={`show-hint${ready && scene === 0 ? ' is-on' : ''}`} tabIndex={ready && scene === 0 ? undefined : -1} onClick={scrollOn}>اعمل سكرول لتحت<ChevronDown size={26} strokeWidth={3} aria-hidden="true" /></button>
      </div>
    </section>
  );
}
