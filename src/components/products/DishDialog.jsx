import { useMenu } from '../../context/MenuContext';
import useDishRoute from '../../hooks/useDishRoute';
import MealBuilder from '../builder/MealBuilder';

/** Opens the dish named in the address. Swiping to another dish keeps the same sheet open, with its extras. */
export default function DishDialog() {
  const { products } = useMenu();
  const { dishId, closeDish, swapDish } = useDishRoute();
  const product = dishId && products.find((entry) => entry.id === dishId);
  return product ? <MealBuilder product={product} onSwap={swapDish} onClose={closeDish} /> : null;
}
