import { useCallback, useEffect, useRef, useState } from 'react';
import Header from '../components/layout/Header';
import TurningTable from '../components/home/TurningTable';
import MealPicker from '../components/home/MealPicker';
import ShowStage from '../components/show/ShowStage';
import { canShow, finishShow } from '../components/show/canShow';
import CategorySection from '../components/categories/CategorySection';
import OffersSection from '../components/offers/OffersSection';
import ProductGrid from '../components/products/ProductGrid';
import DishDialog from '../components/products/DishDialog';
import CartButton from '../components/cart/CartButton';
import Plate from '../components/ui/Plate';
import { useMenu } from '../context/MenuContext';
import MenuState from '../components/ui/MenuState';
import useHandheld from '../hooks/useHandheld';
import { useCart } from '../context/CartContext';
import { formatCategoryCount, formatPrice } from '../utils/format';
import { glideOnCategoryLinks, glideTo } from '../utils/motion';
import { categoryPlates } from '../utils/picks';
import { searchProducts } from '../utils/search';

// Bread, sauces and drinks need little room, so more of them fit in a row.
const SMALL_ICONS = ['fries', 'cup'];

export default function MenuPage() {
  const { categories, products, loading, error, store } = useMenu();
  const [selected, setSelected] = useState('');
  const [query, setQuery] = useState('');
  const { count, activeOffers } = useCart();
  const [show, setShow] = useState(canShow);
  const handheld = useHandheld();
  const endShow = useCallback(() => setShow(false), []);
  const openedHash = useRef(false);
  const pendingCategory = useRef('');
  const content = useRef();
  const available = products.filter((product) => product.isAvailable);
  const lowest = new Map(categoryPlates(categories, products, activeOffers).map((category) => [category.id, category.from]));
  const searching = !!query.trim();
  const results = searching ? searchProducts(available, categories, query) : [];

  useEffect(() => {
    let frame;
    function updateSelection() {
      frame = undefined;
      const sections = [...document.querySelectorAll('[data-category]')];
      const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3;
      const offset = (document.querySelector('.category-section')?.offsetHeight || 100) + 45;
      const active = atBottom ? sections.at(-1) : sections.filter((section) => section.getBoundingClientRect().top <= offset).at(-1);
      setSelected(active?.dataset.category || '');
    }
    function scheduleUpdate() {
      if (frame === undefined) frame = requestAnimationFrame(updateSelection);
    }
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);
    // Follow a shared #category link once, not again on every background menu refresh.
    const hash = window.location.hash;
    if (categories.length && !openedHash.current) {
      openedHash.current = true;
      if (hash.startsWith('#category-')) requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
    }
    scheduleUpdate();
    return () => {
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      cancelAnimationFrame(frame);
    };
  }, [categories]);

  useEffect(() => {
    document.addEventListener('click', glideOnCategoryLinks);
    return () => document.removeEventListener('click', glideOnCategoryLinks);
  }, []);

  // Leaving for the cart or checkout counts as having seen the opening.
  useEffect(() => finishShow, []);

  // A category chosen from search results only exists once the full menu is back.
  useEffect(() => {
    if (searching || !pendingCategory.current) return;
    const section = document.getElementById(`category-${pendingCategory.current}`);
    if (section) glideTo(section);
    pendingCategory.current = '';
  }, [searching]);

  function selectCategory(id) {
    if (searching) { pendingCategory.current = id; setQuery(''); }
    setSelected(id);
  }
  function updateQuery(value) {
    // Results replace the sections, so bring their start back into view.
    if (value.trim() && !searching && content.current.getBoundingClientRect().top < 0) content.current.scrollIntoView({ behavior: 'instant' });
    setQuery(value);
  }

  return (
    <div className={count ? 'menu-page has-cart' : 'menu-page'}>
      {!show && handheld
        ? <div className="masthead cloth"><Header /><TurningTable onSelect={selectCategory} /></div>
        : <>
          {show ? <ShowStage onFail={endShow} /> : <div className="picker-top cloth"><Header /><h1 className="sr-only">صحتين وعافية</h1></div>}
          <MealPicker onSelect={selectCategory} />
        </>}
      <main ref={content} id="main-content" className="menu-content" tabIndex={-1}>
        {loading || error ? <MenuState /> : <>
          <CategorySection selected={selected} onSelect={selectCategory} query={query} onQuery={updateQuery} />
          <div className="menu-notices">
            {store && (!store.isOpen || !store.acceptingOrders) && <p className="store-availability-notice" role="status">{!store.isOpen ? 'المطعم مغلق حاليًا، يمكنك تصفح المنيو ولكن لا يمكن إرسال طلب جديد.' : 'استقبال الطلبات متوقف حاليًا. يمكنك تصفح المنيو والمحاولة لاحقًا.'}</p>}
            {store?.announcement && <p className="store-availability-notice">{store.announcement}</p>}
          </div>
          <p className="sr-only" role="status" aria-label="نتائج البحث">{searching ? (results.length ? `${formatCategoryCount(results.length)} في نتائج البحث` : 'لا توجد نتائج') : ''}</p>
          {searching ? <section className="search-results" aria-labelledby="search-title">
            {results.length ? <>
              <div className="section-heading"><h2 id="search-title">نتائج «{query.trim()}»</h2><p>{formatCategoryCount(results.length)}</p></div>
              <ProductGrid products={results} />
            </> : <div className="search-empty">
              <Plate className="state-plate" />
              <h2 id="search-title">ما لقينا «{query.trim()}»</h2>
              <p>جرّب كلمة أقصر، أو ارجع لكل الأصناف.</p>
              <button className="primary-button" type="button" onClick={() => setQuery('')}>اعرض كل المنيو</button>
            </div>}
          </section> : <div className="menu-sections">
            {products.length ? <OffersSection /> : <p className="store-availability-notice">القائمة قيد التحديث، جرّب مرة أخرى لاحقًا.</p>}
            {categories.map((category) => {
              const dishes = available.filter((product) => product.categoryId === category.id);
              return <section key={category.id} id={`category-${category.id}`} data-category={category.id} className={`menu-category${SMALL_ICONS.includes(category.icon) && dishes.length > 2 ? ' is-small' : ''}`} aria-labelledby={`heading-${category.id}`}>
                <div className="category-heading"><h2 id={`heading-${category.id}`}>{category.name}</h2>{dishes.length > 0 && <p><span>{formatCategoryCount(dishes.length)}</span><span className="category-from">تبدأ من <bdi dir="rtl">{formatPrice(lowest.get(category.id))}</bdi></span></p>}</div>
                {dishes.length ? <ProductGrid products={dishes} /> : <p className="category-empty">ما في أصناف متوفرة بهذا القسم حاليًا.</p>}
              </section>;
            })}
          </div>}
        </>}
      </main>
      {!loading && !error && <><CartButton /><DishDialog /></>}
    </div>
  );
}
