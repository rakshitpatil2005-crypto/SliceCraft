import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Home, Pizza, ReceiptText, ShoppingBag, User } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useCartCount } from '@/store/cart';
import { useMe } from '@/lib/query';
import { useUi } from '@/store/ui';

export function MobileTabBar() {
  const count = useCartCount();
  const { data } = useMe();
  const setCartOpen = useUi((state) => state.setCartOpen);

  const items = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/menu', label: 'Menu', icon: Pizza },
    { to: '/orders', label: 'Orders', icon: ReceiptText },
    { to: data?.user ? '/favorites' : '/login', label: data?.user ? 'Saved' : 'Sign in', icon: User },
  ];

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-bg/92 backdrop-blur-xl lg:hidden safe-bottom no-print"
      aria-label="Mobile navigation"
    >
      <div className="mx-auto flex max-w-lg items-stretch justify-between px-2 pt-1.5">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'relative flex flex-1 flex-col items-center gap-1 rounded-2xl px-2 py-1.5 text-[10px] font-semibold transition',
                isActive ? 'text-brand' : 'text-muted',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive ? (
                  <motion.span
                    layoutId="mobile-tab"
                    className="absolute inset-0 -z-10 rounded-2xl bg-brand/10"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  />
                ) : null}
                <item.icon className="h-5 w-5" />
                {item.label}
              </>
            )}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="relative flex flex-1 flex-col items-center gap-1 rounded-2xl px-2 py-1.5 text-[10px] font-semibold text-muted"
          data-cart-target-mobile="true"
        >
          <span className="relative">
            <ShoppingBag className="h-5 w-5" />
            {count > 0 ? (
              <span className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full gradient-brand px-1 text-[9px] font-bold text-white">
                {count}
              </span>
            ) : null}
          </span>
          Cart
        </button>
      </div>
    </nav>
  );
}
