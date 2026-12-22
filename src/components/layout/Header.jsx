import { Menu, ShoppingBag, X, ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { useEffect, useRef, useState } from 'react';
import logo from '../../assets/logo.png';
import { useCart } from '../../context/CartContext';
import { useMenu } from '../../context/MenuContext';
import { formatItemCount } from '../../utils/format';
import FoodIcon from '../ui/FoodIcon';
import SafeImage from '../ui/SafeImage';

export default function Header({ compact = false }) {
  const { categories, store } = useMenu();
  const { count } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef();
  const buttonRef = useRef();
  const accepting = store?.isOpen && store.acceptingOrders;
  useEffect(() => {
    if (!menuOpen) return;
    function close(event) {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      if (event.type === 'pointerdown' && (menuRef.current?.contains(event.target) || buttonRef.current?.contains(event.target))) return;
      setMenuOpen(false);
      if (event.type === 'keydown') buttonRef.current?.focus();
    }
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, [menuOpen]);

  return (
    <header className={`brand-header ${compact ? 'brand-header--compact' : ''}`}>
      <div className="header-start">
        {compact ? (
          <Link to="/" className="header-button" aria-label="العودة للقائمة"><ArrowRight size={24} aria-hidden="true" /><span>المنيو</span></Link>
        ) : (
          <button ref={buttonRef} type="button" className="header-button" aria-label={menuOpen ? 'إغلاق قائمة الأقسام' : 'فتح قائمة الأقسام'} aria-expanded={menuOpen} aria-controls="header-navigation" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}<span>الأقسام</span>
          </button>
        )}
        {menuOpen && <nav ref={menuRef} id="header-navigation" className="header-navigation" aria-label="أقسام القائمة">
          {categories.map((category) => <a key={category.id} href={`${import.meta.env.BASE_URL}#category-${category.id}`} onClick={() => setMenuOpen(false)}><SafeImage src={category.image} width="48" height="48" fallback={<span className="category-fallback"><FoodIcon name={category.icon} /></span>} />{category.name}</a>)}
          {!categories.length && <p>الأقسام غير متاحة حاليًا.</p>}
        </nav>}
        {!compact && store && <p className={`store-status ${accepting ? 'is-open' : ''}`}>{accepting ? 'نستقبل الطلبات الآن' : store.isOpen ? 'الطلبات متوقفة مؤقتًا' : 'المطعم مغلق الآن'}</p>}
      </div>
      <Link to="/" className="brand-logo" aria-label="مطعم ومطبخ العائلة — الرئيسية">
        <img src={logo} alt="مطعم ومطبخ العائلة" width="447" height="447" fetchPriority="high" />
      </Link>
      <Link to="/cart" className="header-button header-cart" aria-label={`السلة، ${formatItemCount(count)}`}>
        <ShoppingBag size={24} aria-hidden="true" /><span>السلة</span>
        {count > 0 && <b key={count} className="count-badge">{count}</b>}
      </Link>
    </header>
  );
}
