import type { CategoryId, CrustId, Fulfilment, OrderStatus, PaymentMethod, PaymentStatus, Role, SizeId } from './constants';

/** Form-input types live with their Zod schemas; re-exported here for convenience. */
export type {
  AddressInput,
  CouponInput,
  CreateOrderInput,
  LoginInput,
  MenuItemInput,
  SignupInput,
} from './validation';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  loyaltyPoints: number;
  createdAt: string;
}

export interface MenuItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: CategoryId;
  basePrice: number;
  image: string;
  accent: string;
  veg: boolean;
  spicy: number; // 0-3
  tags: string[];
  available: boolean;
  stock: number;
  calories: number;
  rating: number;
  ratingCount: number;
}

export interface Topping {
  id: string;
  name: string;
  type: 'veg' | 'nonveg' | 'cheese' | 'sauce';
  price: number;
  stock: number;
  available: boolean;
}

export interface Address {
  id: string;
  label: string;
  name: string;
  phone: string;
  house: string;
  street: string;
  area: string;
  city: string;
  pincode: string;
  landmark: string | null;
}

export interface Coupon {
  code: string;
  description: string;
  type: 'PERCENT' | 'FLAT';
  value: number;
  minSubtotal: number;
  maxDiscount: number | null;
  active: boolean;
  expiresAt: string | null;
}

/** What the client sends; the server re-prices everything from the menu. */
export interface CartLinePayload {
  menuItemId: string;
  quantity: number;
  sizeId?: SizeId;
  crustId?: CrustId;
  /** Half-and-half: menu item id + leftovers of the second half. */
  halfOfItemId?: string | null;
  toppingIds?: string[];
  /** Client-side hint only — never trusted for pricing. */
  note?: string | null;
}

export interface PricedLine {
  key: string;
  menuItemId: string;
  name: string;
  category: CategoryId;
  image: string;
  quantity: number;
  sizeId: SizeId | null;
  crustId: CrustId | null;
  halfName: string | null;
  halfOfItemId: string | null;
  toppingNames: string[];
  toppings: { id: string; name: string; price: number }[];
  unitPrice: number;
  lineTotal: number;
  note: string | null;
}

export interface PriceTotals {
  subtotal: number;
  couponDiscount: number;
  pointsDiscount: number;
  discount: number;
  taxable: number;
  tax: number;
  deliveryFee: number;
  total: number;
  pointsRedeemed: number;
  pointsEarned: number;
  freeDeliveryGap: number;
}

export interface OrderItemDTO {
  id: string;
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  sizeId: string | null;
  crustId: string | null;
  halfName: string | null;
  halfOfItemId: string | null;
  toppings: { id: string; name: string; price: number }[];
  image: string;
  category: CategoryId;
  note: string | null;
}

export interface OrderEventDTO {
  status: OrderStatus;
  at: string;
  actorRole: Role | 'SYSTEM';
  note: string | null;
}

export interface OrderDTO {
  id: string;
  code: string;
  status: OrderStatus;
  fulfilment: Fulfilment;
  slot: string;
  slotLabel: string;
  address: Address | null;
  items: OrderItemDTO[];
  subtotal: number;
  discount: number;
  tax: number;
  deliveryFee: number;
  total: number;
  pointsRedeemed: number;
  pointsEarned: number;
  couponCode: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef: string | null;
  rating: number | null;
  review: string | null;
  riderName: string | null;
  etaMinutes: number | null;
  deliveryPin: string | null;
  createdAt: string;
  events: OrderEventDTO[];
  customer?: { id: string; name: string; email: string; phone: string | null };
}

export interface AuthResponse {
  user: PublicUser;
  token?: string;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface MenuQuery {
  search?: string;
  category?: CategoryId | 'all';
  diet?: 'all' | 'veg' | 'nonveg';
  sort?: 'popular' | 'price-asc' | 'price-desc' | 'rating';
  maxPrice?: number;
  page?: number;
  pageSize?: number;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface PaymentIntentDTO {
  mode: 'razorpay' | 'simulator';
  orderId: string;
  amount: number; // paise
  currency: 'INR';
  keyId: string | null;
  razorpayOrderId: string | null;
  message: string;
}

export interface AdminStats {
  range: string;
  revenue: number;
  orders: number;
  averageOrderValue: number;
  cancelled: number;
  statusBreakdown: { status: OrderStatus; count: number }[];
  revenueByDay: { day: string; revenue: number; orders: number }[];
  topItems: { name: string; quantity: number; revenue: number }[];
  newUsers: number;
}
