import { ArrowUp, Phone } from 'lucide-react';
import { useMenu } from '../../context/MenuContext';
import { scrollToTop } from '../../utils/motion';
import Plate from '../ui/Plate';

const credits = [
  { label: 'المشروع الأصلي', name: '@jawadshahen28', href: 'https://github.com/jawadshahen28/family-restaurant-menu' },
  { label: 'تعديل وتطوير', name: '@ahmadessawii06', href: 'https://github.com/ahmadessawii06', author: true },
];

function GitHubMark() {
  return <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" /></svg>;
}

export default function Footer() {
  const { store } = useMenu();
  return <footer className="site-footer">
    <div className="footer-main">
      <div className="footer-words">
        <p className="footer-line"><span>من عيلتنا…</span>{' '}<span>لعيلتكم</span></p>
        <strong className="footer-name">{store?.restaurantName || 'مطعم ومطبخ العائلة'}</strong>
        {store?.phone && <a className="footer-phone" href={`tel:${store.phone}`}><Phone size={20} aria-hidden="true" /><bdi>{store.phone}</bdi></a>}
      </div>
      <img className="footer-bucket" src={`${import.meta.env.BASE_URL}images/footer-bucket.webp`} alt="" width="1200" height="1092" loading="lazy" decoding="async" />
    </div>
    <div className="footer-end">
      {credits.map(({ label, name, href, author }) => <a key={href} className={author ? 'credit credit--author' : 'credit'} href={href} target="_blank" rel="noreferrer">
        <Plate><GitHubMark /></Plate>
        <span><small>{label}</small><strong><bdi dir="ltr">{name}</bdi></strong></span>
      </a>)}
      <a className="footer-models" href={`${import.meta.env.BASE_URL}models/show/CREDITS.txt`} target="_blank" rel="noreferrer">مصادر مجسّمات الأكل 3D</a>
      <button className="back-to-top" type="button" onClick={scrollToTop}><ArrowUp size={18} aria-hidden="true" />العودة إلى أعلى الصفحة</button>
    </div>
  </footer>;
}
