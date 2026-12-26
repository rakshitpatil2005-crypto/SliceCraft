import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { Suspense, useEffect } from 'react';
import { Header } from './Header';
import { Footer } from './Footer';
import { MobileTabBar } from './MobileTabBar';
import { CartDrawer } from '@/components/cart/CartDrawer';
import { Toaster } from '@/components/ui/feedback';
import { PageTransition } from '@/components/motion';
import { PageLoader } from '@/components/ui/feedback';

export function Layout() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:text-white"
      >
        Skip to content
      </a>
      <Header />
      <div className="flex-1 pb-20 lg:pb-0" id="main">
        {/* Lazy pages suspend here, below the layout chrome: a route change must never
            unmount the cart drawer (a portalled overlay that would be orphaned). */}
        <Suspense fallback={<PageLoader />}>
          <AnimatePresence mode="wait" initial={false}>
            <PageTransition key={location.pathname}>
              <Outlet />
            </PageTransition>
          </AnimatePresence>
        </Suspense>
      </div>
      <Footer />
      <MobileTabBar />
      <CartDrawer />
      <Toaster />
    </div>
  );
}
