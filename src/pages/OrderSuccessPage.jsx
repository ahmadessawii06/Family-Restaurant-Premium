import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import Header from '../components/layout/Header';
import OrderNotice from '../components/checkout/OrderNotice';
import OrderSummary from '../components/checkout/OrderSummary';
import Plate from '../components/ui/Plate';
import { loadOrder } from '../services/orderService';

const statusSteps = ['جديد', 'تم استلام الطلب', 'تم التجهيز'];
const stepForStatus = { new: 0, confirmed: 0, received: 1, preparing: 1, prepared: 2, ready: 2, completed: 2 };

function OrderTrack({ status }) {
  const current = stepForStatus[status] ?? 0;
  return <ol className="order-track" aria-label="حالة الطلب">
    {statusSteps.map((label, index) => <li key={label} className={index < current ? 'is-done' : ''} aria-current={index === current ? 'step' : undefined}><span aria-hidden="true">{index <= current && <Check size={18} strokeWidth={3} />}</span><b>{label}</b></li>)}
  </ol>;
}

export default function OrderSuccessPage() {
  const { orderId } = useParams();
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get('token');
  const [result, setResult] = useState({ loading: true });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setResult({ loading: true });
    loadOrder(orderId, token, { signal: controller.signal }).then((order) => setResult({ order, loading: false })).catch((error) => { if (error.name !== 'AbortError') setResult({ error: error.message, loading: false }); });
    return () => controller.abort();
  }, [orderId, token, retry]);
  const { order } = result;
  const cancelled = order?.status === 'cancelled';
  return <>
    <Header compact />
    <main id="main-content" className="flow-page order-success-page" tabIndex={-1}>
      <div className="flow-head cloth">
        {order && <div className="confirmation-hero">
          <Plate className="confirmation-check">{!cancelled && !order.isDemo && <Check strokeWidth={3} aria-hidden="true" />}</Plate>
          <h1>{cancelled ? 'تم إلغاء الطلب' : order.isDemo ? 'هذا طلب تجريبي' : 'تم تأكيد طلبك بنجاح!'}</h1>
          {!cancelled && <p>{order.isDemo ? 'الطلب ما انبعت للمطعم.' : 'صحتين وعافية!'}</p>}
        </div>}
      </div>
      <div className="flow-body">
        {result.loading ? <div className="api-menu-state is-loading" role="status"><Plate className="state-plate" /><p>جارٍ تحميل تفاصيل طلبك…</p></div> : !order ? <div className="missing-order">
          <Plate className="state-plate" />
          <h1>{result.error ? 'تعذّر عرض الطلب' : 'الطلب غير موجود'}</h1>
          <p>{result.error || 'قد يكون الرابط غير صحيح، أو يفتقد رمز الوصول الخاص بهذا الطلب.'}</p>
          {result.error && <button className="primary-button" type="button" onClick={() => setRetry((value) => value + 1)}>إعادة المحاولة</button>}
          <Link className={result.error ? 'cart-continue-shopping' : 'primary-button'} to="/">تصفح المنيو<ArrowLeft size={20} aria-hidden="true" /></Link>
        </div> : <>
          <Link className="back-link" to="/"><ArrowRight size={18} aria-hidden="true" />العودة إلى المنيو</Link>
          <div className="confirmation-layout">
            <section className="confirmation-details" aria-labelledby="order-details-title">
              <h2 id="order-details-title" className="sr-only">تفاصيل الطلب</h2>
              <p className="confirmation-reference"><span>رقم الطلب</span><bdi data-testid="order-reference">{order.orderNumber}</bdi></p>
              {!cancelled && !order.isDemo && <OrderTrack status={order.status} />}
              <dl>
                <div><dt>الاسم</dt><dd>{order.customer.name}</dd></div>
                <div><dt>رقم الهاتف</dt><dd><bdi>{order.customer.phone}</bdi></dd></div>
                {order.fulfillmentType === 'delivery' && <div className="confirmation-wide"><dt>عنوان التوصيل</dt><dd>{order.deliveryAddress}</dd></div>}
                {order.notes && <div className="confirmation-wide"><dt>ملاحظاتك</dt><dd>{order.notes}</dd></div>}
                <div className="confirmation-wide"><dt>وقت الطلب</dt><dd>{new Intl.DateTimeFormat('ar-PS', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jerusalem' }).format(new Date(order.createdAt))}</dd></div>
              </dl>
              {!cancelled && !order.isDemo && <OrderNotice confirmed />}
            </section>
            <div className="confirmation-side">
              <OrderSummary items={order.items} productsSubtotal={order.productsSubtotal} fulfillmentType={order.fulfillmentType} />
              <Link className="primary-button" to="/">العودة إلى المنيو<ArrowLeft size={20} aria-hidden="true" /></Link>
            </div>
          </div>
        </>}
      </div>
    </main>
  </>;
}
