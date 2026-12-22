import { ArrowRight, ChevronLeft, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import Header from '../components/layout/Header';
import QuantitySelector from '../components/products/QuantitySelector';
import Plate from '../components/ui/Plate';
import { useCart } from '../context/CartContext';
import { formatPrice, formatItemCount } from '../utils/format';
import EmptyCart from '../components/cart/EmptyCart';
import { useMenu } from '../context/MenuContext';
import MenuState from '../components/ui/MenuState';

const MAX_TABLE_PLATES = 6;

export default function CartPage() {
  const { loading, error } = useMenu();
  const { items, count, total, changeQuantity, removeItem, unavailableItems } = useCart();
  const ready = !loading && !error;
  return (
    <>
      <Header compact />
      <main id="main-content" className="cart-page" tabIndex={-1}>
        <div className="flow-head cloth">
          <div className="flow-title">
            <Link className="back-link" to="/"><ArrowRight size={18} aria-hidden="true" />العودة لقائمة الطعام</Link>
            <h1>سلة المشتريات</h1>
            {ready && count > 0 && <p>{formatItemCount(count)} على سفرتك</p>}
          </div>
          {ready && items.length > 0 && <div className="set-table" aria-hidden="true">{items.slice(0, MAX_TABLE_PLATES).map((item) => <Plate key={item.id} src={item.image} eager>{item.quantity > 1 && <b>{item.quantity}×</b>}</Plate>)}</div>}
        </div>
        <div className="flow-body">
          {!ready ? <MenuState /> : items.length === 0 ? <EmptyCart /> : <div className="cart-layout">
            <div className="cart-items">{items.map((item) => <article key={item.id} className="cart-item" data-cart-product-id={item.id}>
              <Plate src={item.image} />
              <div className="cart-item-info"><h2>{item.name}</h2><span className="cart-unit-price">سعر القطعة: {formatPrice(item.price)}</span>{!item.isAvailable && <span className="cart-unavailable">غير متوفر حاليًا</span>}</div>
              <strong className="cart-item-total">{formatPrice(item.subtotal)}</strong>
              <div className="cart-item-controls">
                <QuantitySelector name={item.name} quantity={item.quantity} canIncrease={item.isAvailable} onChange={(delta) => changeQuantity(item.id, delta)} />
                <button className="remove-button" type="button" aria-label={`إزالة ${item.name} من السلة`} onClick={() => removeItem(item.id)}><Trash2 size={20} aria-hidden="true" /></button>
              </div>
            </article>)}</div>
            <aside className="cart-totals slip" aria-labelledby="cart-summary-title">
              <h2 id="cart-summary-title">ملخص السلّة</h2>
              <div className="slip-row"><span>عدد القطع</span><strong>{count}</strong></div>
              <div className="slip-row slip-total"><span>مجموع المنتجات</span><strong data-testid="cart-total">{formatPrice(total)}</strong></div>
              {unavailableItems.length > 0 ? <><p className="cart-unavailable" role="alert">احذف الأصناف غير المتوفرة حتى تكمل طلبك.</p><button className="primary-button" type="button" disabled>المتابعة لإتمام الطلب</button></> : <Link className="primary-button" to="/checkout">المتابعة لإتمام الطلب<ChevronLeft size={20} aria-hidden="true" /></Link>}
              <Link className="cart-continue-shopping" to="/">أضف كمان إشي طيب</Link>
            </aside>
          </div>}
        </div>
      </main>
    </>
  );
}
