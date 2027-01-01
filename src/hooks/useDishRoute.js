import { useLocation, useNavigate } from 'react-router';

/** Dish details live in ?dish=…, so the phone's Back button closes them and links can be shared. */
export default function useDishRoute() {
  const location = useLocation();
  const navigate = useNavigate();

  function searchWith(id) {
    const params = new URLSearchParams(location.search);
    if (id) params.set('dish', id); else params.delete('dish');
    return params.toString() ? `?${params}` : '';
  }
  function openDish(id) {
    navigate({ pathname: location.pathname, search: searchWith(id), hash: location.hash }, { state: { fromMenu: true } });
  }
  /** Another dish in the same sheet: Back still closes it, rather than stepping through every dish seen. */
  function swapDish(id) {
    navigate({ pathname: location.pathname, search: searchWith(id), hash: location.hash }, { replace: true, state: location.state });
  }
  function closeDish() {
    if (location.state?.fromMenu) navigate(-1);
    else navigate({ pathname: location.pathname, search: searchWith(null), hash: location.hash }, { replace: true });
  }
  return { dishId: new URLSearchParams(location.search).get('dish'), openDish, swapDish, closeDish };
}
