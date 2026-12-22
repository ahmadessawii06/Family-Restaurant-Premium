import { RefreshCw } from 'lucide-react';
import { useMenu } from '../../context/MenuContext';
import Plate from './Plate';

export default function MenuState() {
  const { loading, error, refreshMenu } = useMenu();
  if (loading) return <div className="api-menu-state is-loading" role="status">
    <Plate className="state-plate" /><p>جارٍ تحميل قائمة الطعام…</p>
    <div className="state-skeleton" aria-hidden="true"><i /><i /><i /></div>
  </div>;
  return <div className="api-menu-state is-error" role="alert">
    <Plate className="state-plate" /><p>{error}</p>
    <button className="primary-button" type="button" onClick={refreshMenu}><RefreshCw size={18} aria-hidden="true" />إعادة المحاولة</button>
  </div>;
}
