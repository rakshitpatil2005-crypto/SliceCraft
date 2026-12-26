import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Heart,
  ChefHat,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  Moon,
  ReceiptText,
  Search,
  ShoppingBag,
  Sun,
  User,
  X,
  Bike,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';
import { useLogout, useMe } from '@/lib/query';
import { useCartCount } from '@/store/cart';
import { useUi } from '@/store/ui';
import { toast } from '@/store/toast';
import { Badge, IconButton } from '@/components/ui/primitives';
import { Logo } from './Logo';

const NAV = [
  { to: '/menu', label: 'Menu' },
  { to: '/build', label: 'Build your own' },
  { to: '/orders', label: 'Orders' },
  { to: '/track', label: 'Track' },
];

const staffLinks = {
  ADMIN: { to: '/admin', label: 'Admin studio', icon: LayoutDashboard },
  KITCHEN: { to: '/kitchen', label: 'Kitchen board', icon: ChefHat },
  RIDER: { to: '/rider', label: 'Rider queue', icon: Bike },
} as const;

export function Header() {
  const { data } = useMe();
  const user = data?.user ?? null;
  const count = useCartCount();
  const theme = useUi((state) => state.theme);
  const toggleTheme = useUi((state) => state.toggleTheme);
  const setCartOpen = useUi((state) => state.setCartOpen);
  const cartPulse = useUi((state) => state.cartPulse);
  const logout = useLogout();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [location.pathname]);

  const staff = user ? staffLinks[user.role as keyof typeof staffLinks] : null;

  return (
    <header
      className={cn(
        'sticky top-0 z-50 w-full border-b transition-all duration-300',
        scrolled ? 'border-line/80 bg-bg/85 backdrop-blur-xl' : 'border-transparent bg-bg/40 backdrop-blur-md',
      )}
    >
      <div className="container-page flex h-16 items-center justify-between gap-3 sm:h-18">
        <div className="flex items-center gap-3">
          <Logo />
          <Badge tone="brand" className="hidden md:inline-flex">
            Demo ready
          </Badge>
        </div>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'relative rounded-full px-3.5 py-2 text-sm font-medium transition',
                  isActive ? 'text-ink' : 'text-muted hover:text-ink',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {item.label}
                  {isActive ? (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 -z-10 rounded-full bg-raised"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    />
                  ) : null}
                </>
              )}
            </NavLink>
          ))}
          {staff ? (
            <NavLink
              to={staff.to}
              className="ml-1 inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand/10 px-3 py-1.5 text-xs font-semibold text-brand transition hover:bg-brand/15"
            >
              <staff.icon className="h-3.5 w-3.5" />
              {staff.label}
            </NavLink>
          ) : null}
        </nav>

        <div className="flex items-center gap-1.5">
          <IconButton label="Search the menu" className="hidden sm:inline-flex" onClick={() => navigate('/menu?focus=search')}>
            <Search className="h-4 w-4" />
          </IconButton>

          <IconButton label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleTheme}>
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </IconButton>

          <motion.button
            type="button"
            data-cart-target="true"
            onClick={() => setCartOpen(true)}
            aria-label={`Open cart, ${count} items`}
            className="relative inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface/80 px-3 text-sm font-semibold transition hover:border-brand/40 hover:text-brand"
            key={cartPulse}
            initial={{ scale: 1 }}
            animate={cartPulse ? { scale: [1, 1.12, 1] } : {}}
            transition={{ duration: 0.4 }}
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">Cart</span>
            <AnimatePresence>
              {count > 0 ? (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  className="grid h-5 min-w-5 place-items-center rounded-full gradient-brand px-1 text-[11px] font-bold text-white"
                >
                  {count}
                </motion.span>
              ) : null}
            </AnimatePresence>
          </motion.button>

          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountOpen((open) => !open)}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface/80 pl-1 pr-2.5 text-sm font-semibold transition hover:border-brand/40"
                aria-haspopup="menu"
                aria-expanded={accountOpen}
              >
                <span className="grid h-8 w-8 place-items-center rounded-full bg-raised text-xs font-bold text-brand">
                  {initials(user.name)}
                </span>
                <span className="hidden max-w-24 truncate sm:inline">{user.name.split(' ')[0]}</span>
              </button>
              <AnimatePresence>
                {accountOpen ? (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    role="menu"
                    className="absolute right-0 top-12 w-64 overflow-hidden rounded-2xl border border-line bg-surface shadow-lift"
                  >
                    <div className="border-b border-line/70 px-4 py-3">
                      <p className="truncate text-sm font-semibold">{user.name}</p>
                      <p className="truncate text-xs text-muted">{user.email}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <Badge tone="brand">{user.role.toLowerCase()}</Badge>
                        <Badge tone="accent">{user.loyaltyPoints} pts</Badge>
                      </div>
                    </div>
                    <div className="p-1.5">
                      <Link to="/orders" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-raised">
                        <ReceiptText className="h-4 w-4 text-muted" /> Order history
                      </Link>
                      <Link to="/favorites" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-raised">
                        <Heart className="h-4 w-4 text-muted" /> Favourites
                      </Link>
                      {staff ? (
                        <Link to={staff.to} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-raised">
                          <staff.icon className="h-4 w-4 text-muted" /> {staff.label}
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        onClick={() =>
                          logout.mutate(undefined, {
                            onSuccess: () => {
                              toast.info('Signed out', 'Your cart is saved on this device.');
                              navigate('/');
                            },
                          })
                        }
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-danger hover:bg-danger/10"
                      >
                        <LogOut className="h-4 w-4" /> Sign out
                      </button>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          ) : (
            <Link
              to="/login"
              className="inline-flex h-10 items-center gap-2 rounded-full gradient-brand px-4 text-sm font-semibold text-white shadow-[0_10px_30px_-12px_rgb(var(--brand)/0.7)] transition hover:brightness-105"
            >
              <User className="h-4 w-4" />
              <span className="hidden sm:inline">Sign in</span>
            </Link>
          )}

          <IconButton label="Open menu" className="lg:hidden" onClick={() => setMobileOpen((open) => !open)}>
            {mobileOpen ? <X className="h-4 w-4" /> : <MenuIcon className="h-4 w-4" />}
          </IconButton>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-line/70 bg-bg/95 backdrop-blur-xl lg:hidden"
          >
            <div className="container-page grid gap-1 py-3">
              {NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'rounded-2xl px-4 py-3 text-sm font-medium transition',
                      isActive ? 'bg-raised text-ink' : 'text-muted hover:bg-raised hover:text-ink',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              {staff ? (
                <Link to={staff.to} className="rounded-2xl px-4 py-3 text-sm font-semibold text-brand hover:bg-brand/10">
                  {staff.label}
                </Link>
              ) : null}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
