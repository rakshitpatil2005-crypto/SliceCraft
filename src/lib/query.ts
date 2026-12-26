import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AdminStats, Address, Coupon, MenuItem, OrderDTO, Paginated, PublicUser, Topping } from '@shared/types';
import type { Slot } from '@shared/slots';
import { api } from './api';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        const status = (error as { status?: number }).status;
        if (status && status >= 400 && status < 500) return false;
        return failureCount < 2;
      },
    },
  },
});

export const queryKeys = {
  me: ['me'] as const,
  loyalty: ['loyalty'] as const,
  menu: (params: Record<string, string | number | undefined>) => ['menu', params] as const,
  menuItem: (slug: string) => ['menu-item', slug] as const,
  toppings: ['toppings'] as const,
  slots: ['slots'] as const,
  addresses: ['addresses'] as const,
  favorites: ['favorites'] as const,
  orders: ['orders'] as const,
  order: (id: string) => ['order', id] as const,
  track: (id: string) => ['track', id] as const,
  quote: (payload: unknown) => ['quote', payload] as const,
  paymentConfig: ['payment-config'] as const,
  reviews: ['reviews'] as const,
  recommended: ['recommended'] as const,
  adminStats: (range: string) => ['admin-stats', range] as const,
  adminUsers: ['admin-users'] as const,
  adminMenu: ['admin-menu'] as const,
  adminToppings: ['admin-toppings'] as const,
  adminCoupons: ['admin-coupons'] as const,
  adminOrders: ['admin-orders'] as const,
  adminAttention: ['admin-attention'] as const,
  staffOrders: (scope: string) => ['staff-orders', scope] as const,
};

export interface MenuResponse extends Paginated<MenuItem> {
  categories: { id: string; label: string; count: number }[];
}

export interface QuoteResponse {
  lines: {
    key: string;
    menuItemId: string;
    name: string;
    category: MenuItem['category'];
    image: string;
    quantity: number;
    sizeId: string | null;
    crustId: string | null;
    halfName: string | null;
    halfOfItemId: string | null;
    toppingNames: string[];
    toppings: { id: string; name: string; price: number }[];
    unitPrice: number;
    lineTotal: number;
    note: string | null;
  }[];
  totals: import('@shared/types').PriceTotals;
  coupon: Pick<Coupon, 'code' | 'description' | 'type' | 'value'> | null;
  couponError: string | null;
}

export const useMe = () =>
  useQuery({
    queryKey: queryKeys.me,
    queryFn: () => api<{ user: PublicUser | null }>('/auth/me'),
    staleTime: 60_000,
  });

export const useMenu = (params: Record<string, string | number | undefined>) =>
  useQuery({
    queryKey: queryKeys.menu(params),
    queryFn: () => {
      const search = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== '' && value !== 'all') search.set(key, String(value));
      });
      return api<MenuResponse>(`/menu?${search.toString()}`);
    },
    placeholderData: (previous) => previous,
  });

export const useMenuItem = (slug: string) =>
  useQuery({
    queryKey: queryKeys.menuItem(slug),
    queryFn: () => api<{ item: MenuItem; related: MenuItem[] }>(`/menu/${slug}`),
    enabled: Boolean(slug),
  });

export const useToppings = () =>
  useQuery({
    queryKey: queryKeys.toppings,
    queryFn: () => api<{ items: Topping[] }>('/toppings'),
    staleTime: 5 * 60_000,
  });

export const useSlots = () =>
  useQuery({
    queryKey: queryKeys.slots,
    queryFn: () => api<{ items: Slot[]; all: Slot[] }>('/slots'),
    staleTime: 60_000,
  });

export const useRecommended = () =>
  useQuery({
    queryKey: queryKeys.recommended,
    queryFn: () => api<{ items: MenuItem[]; reason: string }>('/menu/recommended'),
  });

export const useReviews = () =>
  useQuery({
    queryKey: queryKeys.reviews,
    queryFn: () =>
      api<{ items: { orderId: string; code: string; stars: number; comment: string | null; customerName: string; createdAt: string }[] }>(
        '/reviews',
      ),
  });

export const useAddresses = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.addresses,
    queryFn: () => api<{ items: Address[] }>('/addresses'),
    enabled,
  });

export const useFavorites = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.favorites,
    queryFn: () => api<{ items: string[] }>('/favorites'),
    enabled,
  });

export const useOrders = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.orders,
    queryFn: () => api<{ items: OrderDTO[] }>('/orders'),
    enabled,
  });

export const useOrder = (id: string | undefined) =>
  useQuery({
    queryKey: queryKeys.order(id ?? ''),
    queryFn: () => api<{ order: OrderDTO }>(`/orders/${id}`),
    enabled: Boolean(id),
  });

export const useTrackedOrder = (id: string | undefined, live: boolean) =>
  useQuery({
    queryKey: queryKeys.track(id ?? ''),
    queryFn: () => api<{ order: OrderDTO; live: boolean; polledAt: string }>(`/orders/${id}/track`),
    enabled: Boolean(id),
    refetchInterval: live ? 5000 : false,
    refetchIntervalInBackground: false,
  });

export const usePaymentConfig = () =>
  useQuery({
    queryKey: queryKeys.paymentConfig,
    queryFn: () => api<{ mode: 'razorpay' | 'simulator'; keyId: string | null; message: string }>('/payments/config'),
    staleTime: 5 * 60_000,
  });

export const useQuote = (payload: {
  items: unknown[];
  fulfilment: 'DELIVERY' | 'PICKUP';
  couponCode?: string | null;
  pointsToRedeem?: number;
}) => {
  const enabled = Boolean(payload.items.length);
  return useQuery({
    queryKey: queryKeys.quote({ ...payload, couponCode: payload.couponCode ?? null }),
    queryFn: () => api<QuoteResponse>('/orders/quote', { method: 'POST', body: payload }),
    enabled,
    staleTime: 10_000,
    retry: false,
  });
};

export interface StaffOrderResponse {
  items: OrderDTO[];
  scope: string;
}

export const useStaffOrders = (scope: 'kitchen' | 'rider' | 'all', enabled = true) =>
  useQuery({
    queryKey: queryKeys.staffOrders(scope),
    queryFn: () => api<StaffOrderResponse>(`/staff/orders?scope=${scope}`),
    enabled,
    refetchInterval: 15_000,
  });

export const useAdminStats = (range: string, enabled = true) =>
  useQuery({
    queryKey: queryKeys.adminStats(range),
    queryFn: () =>
      api<{
        stats: AdminStats;
        reviews: { orderId: string; code: string; stars: number; comment: string | null; customerName: string; createdAt: string }[];
        stockLedger: { id: string; delta: number; reason: string; createdAt: string; menuItemId: string | null; toppingId: string | null }[];
      }>(`/admin/stats?range=${range}`),
    enabled,
  });

export const useAdminUsers = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.adminUsers,
    queryFn: () =>
      api<{ items: (PublicUser & { createdAt: string })[] }>('/admin/users'),
    enabled,
  });

export const useAdminMenu = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.adminMenu,
    queryFn: () => api<{ items: MenuItem[] }>('/admin/menu'),
    enabled,
  });

export const useAdminToppings = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.adminToppings,
    queryFn: () => api<{ items: Topping[] }>('/admin/toppings'),
    enabled,
  });

export const useAdminCoupons = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.adminCoupons,
    queryFn: () =>
      api<{ items: (Coupon & { usedCount: number; usageLimit: number; createdAt: string })[] }>('/admin/coupons'),
    enabled,
  });

export const useAdminOrders = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.adminOrders,
    queryFn: () => api<{ items: OrderDTO[] }>('/admin/orders'),
    enabled,
  });

export const useAdminAttention = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.adminAttention,
    queryFn: () =>
      api<{
        items: {
          orderId: string;
          code: string;
          total: number;
          paymentStatus: string;
          duplicatePayments: { providerPaymentId: string; amount: number; createdAt: string }[];
          refundNeeded: boolean;
        }[];
      }>('/admin/payments/attention'),
    enabled,
  });

export function useInvalidate() {
  const client = useQueryClient();
  return (keys: readonly unknown[][]) => keys.forEach((key) => client.invalidateQueries({ queryKey: key }));
}

export const useLogout = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api<{ ok: true }>('/auth/logout', { method: 'POST' }),
    onSuccess: () => {
      client.setQueryData(queryKeys.me, { user: null });
      client.invalidateQueries();
    },
  });
};
