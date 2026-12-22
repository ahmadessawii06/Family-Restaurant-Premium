import { Store, Truck } from 'lucide-react';
import { formatPrice } from '../../utils/format';

export const DELIVERY_NOTICE = 'السعر لا يشمل رسوم التوصيل، ويتم تحديدها بالتواصل مع المطعم.';

export default function OrderSummary({ items, productsSubtotal, fulfillmentType, title = 'ملخص طلبك' }) {
  const isDelivery = fulfillmentType === 'delivery';
  const FulfillmentIcon = isDelivery ? Truck : Store;
  return <section className="order-summary slip" aria-label={title}>
    <h2>{title}</h2>
    <ul className="order-summary-items">
      {items.map((item) => <li key={item.productId || item.id}>
        <span className="order-quantity"><bdi>{item.quantity}×</bdi></span>
        <div><strong>{item.name}</strong><span>سعر القطعة <bdi dir="rtl">{formatPrice(item.unitPrice ?? item.price)}</bdi></span></div>
        <bdi dir="rtl" className="order-line-total">{formatPrice(item.lineTotal ?? item.subtotal)}</bdi>
      </li>)}
    </ul>
    <div className="slip-row"><span>طريقة الاستلام</span><strong><FulfillmentIcon size={18} aria-hidden="true" />{isDelivery ? 'توصيل' : 'استلام من المطعم'}</strong></div>
    <div className="slip-row slip-total"><span>{isDelivery ? 'الإجمالي بدون التوصيل' : 'الإجمالي'}</span><strong data-testid="order-total"><bdi dir="rtl">{formatPrice(productsSubtotal)}</bdi></strong></div>
    {isDelivery && <p className="delivery-fee-notice"><Truck size={20} aria-hidden="true" />{DELIVERY_NOTICE}</p>}
  </section>;
}
