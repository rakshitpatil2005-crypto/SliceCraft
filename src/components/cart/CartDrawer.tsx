import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ShoppingBag, Trash2 } from 'lucide-react';
import { DELIVERY_FEE, FREE_DELIVERY_THRESHOLD } from '@shared/constants';
import { useCart, displayLineTotal, useCartSubtotal } from '@/store/cart';
import { useUi } from '@/store/ui';
import { useMe } from '@/lib/query';
import { rupees, sizeLabel, crustLabel } from '@/lib/format';
import { Button, QuantityStepper } from '@/components/ui/primitives';
import { Drawer } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/feedback';
import { PizzaDisc } from '@/components/pizza/PizzaVisual2D';

export function CartDrawer() {
  const open = useUi((state) => state.cartOpen);
  const setOpen = useUi((state) => state.setCartOpen);
  const lines = useCart((state) => state.lines);
  const updateQuantity = useCart((state) => state.updateQuantity);
  const removeLine = useCart((state) => state.removeLine);
  const clear = useCart((state) => state.clear);
  const subtotal = useCartSubtotal();
  const { data } = useMe();
  const navigate = useNavigate();
  const location = useLocation();

  // Any navigation closes the drawer, including a push to the path we are already on
  // (react-router mints a new `key`), so "Go to checkout" can never leave it open.
  useEffect(() => {
    setOpen(false);
  }, [location.key, setOpen]);

  const gap = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);
  const estimatedDelivery = subtotal === 0 ? 0 : gap > 0 ? DELIVERY_FEE : 0;

  return (
    <Drawer
      open={open}
      onClose={() => setOpen(false)}
      title={`Your cart${lines.length ? ` · ${lines.length} item${lines.length > 1 ? 's' : ''}` : ''}`}
      footer={
        lines.length ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm text-muted">
              <span>Subtotal</span>
              <span className="font-semibold text-ink">{rupees(subtotal)}</span>
            </div>
            <div className="flex items-center justify-between text-sm text-muted">
              <span>Delivery (est.)</span>
              <span className={estimatedDelivery === 0 ? 'font-semibold text-basil' : 'font-semibold text-ink'}>
                {estimatedDelivery === 0 ? 'Free' : rupees(estimatedDelivery)}
              </span>
            </div>
            {gap > 0 ? (
              <p className="rounded-xl bg-accent/10 px-3 py-2 text-xs font-medium text-accent">
                Add {rupees(gap)} more for free delivery
              </p>
            ) : null}
            <Button
              fullWidth
              size="lg"
              rightIcon={<ArrowRight className="h-4 w-4" />}
              onClick={() => {
                setOpen(false);
                navigate(data?.user ? '/checkout' : '/login?next=/checkout');
              }}
            >
              {data?.user ? 'Go to checkout' : 'Sign in to checkout'}
            </Button>
            <button
              type="button"
              onClick={() => {
                clear();
                setOpen(false);
              }}
              className="w-full text-center text-xs font-medium text-muted transition hover:text-danger"
            >
              Clear cart
            </button>
          </div>
        ) : null
      }
    >
      {lines.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="mx-auto h-9 w-9 text-muted" />}
          title="Your cart is empty"
          description="Start with a Margherita Classica or build a half-and-half pie of your own."
          action={
            <Button
              size="sm"
              onClick={() => {
                setOpen(false);
                navigate('/menu');
              }}
            >
              Browse the menu
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3">
          <AnimatePresence initial={false}>
            {lines.map((line) => (
              <motion.li
                key={line.key}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 24, height: 0, marginBottom: 0 }}
                transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                className="flex gap-3 rounded-2xl border border-line/80 bg-raised/40 p-3"
              >
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-surface">
                  <img src={line.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate text-sm font-semibold">{line.name}</p>
                    <button
                      type="button"
                      aria-label={`Remove ${line.name}`}
                      onClick={() => removeLine(line.key)}
                      className="shrink-0 rounded-full p-1 text-muted transition hover:bg-danger/10 hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-muted">
                    {[
                      sizeLabel(line.sizeId),
                      line.halfName ? `½ + ½ ${line.halfName}` : '',
                      crustLabel(line.crustId),
                      line.toppingNames.join(', '),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <QuantityStepper
                      size="sm"
                      value={line.quantity}
                      onChange={(next) => updateQuantity(line.key, next)}
                    />
                    <span className="text-sm font-semibold tabular-nums">{rupees(displayLineTotal(line))}</span>
                  </div>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
          <li className="mt-4 flex items-center gap-3 rounded-2xl border border-dashed border-line p-3">
            <div className="h-12 w-12 shrink-0">
              <PizzaDisc toppingKinds={['veg', 'cheese', 'nonveg', 'olive']} showSlices={false} />
            </div>
            <p className="text-xs text-muted">
              Half-and-half, extra cheese or a cheese-burst rim — customise any pizza from the menu.
            </p>
          </li>
        </ul>
      )}
    </Drawer>
  );
}
