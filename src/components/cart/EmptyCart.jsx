import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';
import Plate from '../ui/Plate';

export default function EmptyCart() {
  return <div className="empty-cart">
    <div className="empty-plates" aria-hidden="true"><Plate /><Plate /><Plate /></div>
    <h2>سلتك فارغة حاليًا</h2>
    <p>أضف وجباتك المفضلة من المنيو وابدأ طلبك.</p>
    <Link className="primary-button" to="/">تصفح المنيو<ArrowLeft size={20} aria-hidden="true" /></Link>
  </div>;
}
