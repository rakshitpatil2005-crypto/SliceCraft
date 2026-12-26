import { Component, lazy, type ErrorInfo, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/query';
import { Layout } from '@/components/layout/Layout';
import { ErrorState } from '@/components/ui/feedback';
import Home from '@/pages/Home';

const Menu = lazy(() => import('@/pages/Menu'));
const PizzaBuilder = lazy(() => import('@/pages/PizzaBuilder'));
const Checkout = lazy(() => import('@/pages/Checkout'));
const Confirmation = lazy(() => import('@/pages/Confirmation'));
const Track = lazy(() => import('@/pages/Track'));
const Orders = lazy(() => import('@/pages/Orders'));
const Favorites = lazy(() => import('@/pages/Favorites'));
const Login = lazy(() => import('@/pages/Login'));
const Signup = lazy(() => import('@/pages/Signup'));
const Kitchen = lazy(() => import('@/pages/Kitchen'));
const Rider = lazy(() => import('@/pages/Rider'));
const Admin = lazy(() => import('@/pages/Admin'));
const NotFound = lazy(() => import('@/pages/NotFound'));

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) console.error('SliceCraft crashed', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="container-page py-20">
          <ErrorState
            title="Something burnt in the oven"
            error={this.state.error}
            onRetry={() => window.location.reload()}
          />
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary>
        <BrowserRouter>
          {/*
            No <Suspense> here: a boundary around <Routes> unmounts the whole layout
            (header, cart drawer, toaster) every time a lazy page loads. Layout owns
            the boundary, so route transitions only ever swap the page content.
          */}
          <Routes>
              <Route element={<Layout />}>
                <Route index element={<Home />} />
                <Route path="menu" element={<Menu />} />
                <Route path="build" element={<PizzaBuilder />} />
                <Route path="build/:slug" element={<PizzaBuilder />} />
                <Route path="checkout" element={<Checkout />} />
                <Route path="orders" element={<Orders />} />
                <Route path="orders/:id/confirmation" element={<Confirmation />} />
                <Route path="track" element={<Track />} />
                <Route path="track/:id" element={<Track />} />
                <Route path="favorites" element={<Favorites />} />
                <Route path="login" element={<Login />} />
                <Route path="signup" element={<Signup />} />
                <Route path="kitchen" element={<Kitchen />} />
                <Route path="rider" element={<Rider />} />
                <Route path="admin" element={<Admin />} />
                <Route path="404" element={<NotFound />} />
                <Route path="*" element={<Navigate to="/404" replace />} />
              </Route>
          </Routes>
        </BrowserRouter>
      </ErrorBoundary>
    </QueryClientProvider>
  );
}
