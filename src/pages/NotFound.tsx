import { Link } from 'react-router-dom';
import { Home, Pizza } from 'lucide-react';
import { Button } from '@/components/ui/primitives';
import { PizzaDisc } from '@/components/pizza/PizzaVisual2D';

export default function NotFound() {
  return (
    <div className="container-page flex flex-col items-center py-16 text-center">
      <div className="w-40 opacity-80">
        <PizzaDisc toppingKinds={['veg', 'cheese']} />
      </div>
      <p className="eyebrow mt-6">404</p>
      <h1 className="mt-2 text-3xl font-extrabold">This slice went missing</h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        The page you were looking for is not on the menu. Try the full menu, or head back to the oven.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/">
          <Button leftIcon={<Home className="h-4 w-4" />}>Back home</Button>
        </Link>
        <Link to="/menu">
          <Button variant="outline" leftIcon={<Pizza className="h-4 w-4" />}>
            See the menu
          </Button>
        </Link>
      </div>
    </div>
  );
}
