import { z } from 'zod';
import { CATEGORIES, CRUSTS, FULFILMENTS, MAX_ITEM_QUANTITY, MAX_TOPPINGS_PER_PIZZA, PAYMENT_METHODS, ROLES, SIZES, TOPPING_TYPES } from './constants';

const sizeIds = Object.keys(SIZES) as [keyof typeof SIZES, ...(keyof typeof SIZES)[]];
const crustIds = Object.keys(CRUSTS) as [keyof typeof CRUSTS, ...(keyof typeof CRUSTS)[]];

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'That is too long')
  .regex(/[A-Za-z]/, 'Include a letter')
  .regex(/[0-9]/, 'Include a number');

export const signupSchema = z.object({
  name: z.string().trim().min(2, 'Tell us your name').max(60),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{8,15}$/, 'Enter a valid phone number')
    .optional()
    .or(z.literal('')),
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(24).default('Home'),
  name: z.string().trim().min(2, 'Receiver name is required').max(60),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{8,15}$/, 'Enter a valid phone number'),
  house: z.string().trim().min(1, 'Flat / house number is required').max(80),
  street: z.string().trim().min(1, 'Street is required').max(120),
  area: z.string().trim().min(1, 'Area is required').max(120),
  city: z.string().trim().min(2, 'City is required').max(80),
  pincode: z
    .string()
    .trim()
    .regex(/^[1-9][0-9]{5}$/, 'Enter a 6-digit Indian pincode'),
  landmark: z.string().trim().max(120).optional().or(z.literal('')),
});

export const cartLineSchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(MAX_ITEM_QUANTITY),
  sizeId: z.enum(sizeIds).optional(),
  crustId: z.enum(crustIds).optional(),
  halfOfItemId: z.string().min(1).nullable().optional(),
  toppingIds: z.array(z.string().min(1)).max(MAX_TOPPINGS_PER_PIZZA).optional(),
  note: z.string().trim().max(140).nullable().optional(),
});

export const createOrderSchema = z.object({
  items: z.array(cartLineSchema).min(1, 'Your cart is empty').max(30),
  fulfilment: z.enum(FULFILMENTS),
  addressId: z.string().min(1).nullable().optional(),
  slot: z.string().min(5, 'Pick a time slot'),
  couponCode: z.string().trim().toUpperCase().max(24).nullable().optional(),
  paymentMethod: z.enum(PAYMENT_METHODS),
  pointsToRedeem: z.number().int().min(0).max(10_000).optional(),
  notes: z.string().trim().max(300).nullable().optional(),
  idempotencyKey: z.string().trim().min(8).max(80).optional(),
});

export const addAddressSchema = addressSchema;

export const quoteSchema = z.object({
  items: z.array(cartLineSchema).min(1).max(30),
  fulfilment: z.enum(FULFILMENTS),
  couponCode: z.string().trim().toUpperCase().max(24).nullable().optional(),
  pointsToRedeem: z.number().int().min(0).max(10_000).optional(),
  addressId: z.string().min(1).nullable().optional(),
});

export const ratingSchema = z.object({
  stars: z.number().int().min(1).max(5),
  comment: z.string().trim().max(280).optional().or(z.literal('')),
});

export const statusUpdateSchema = z.object({
  status: z.enum(['CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']),
  pin: z.string().regex(/^[0-9]{4}$/, 'Enter the 4-digit PIN').optional(),
  note: z.string().trim().max(200).optional(),
});

export const deliverSchema = z.object({
  pin: z.string().regex(/^[0-9]{4}$/, 'Enter the 4-digit delivery PIN'),
});

export const simulatePaymentSchema = z.object({
  orderId: z.string().min(1),
  outcome: z.enum(['success', 'failure']).default('success'),
});

export const verifyPaymentSchema = z.object({
  orderId: z.string().min(1),
  razorpayPaymentId: z.string().min(3),
  razorpayOrderId: z.string().min(3),
  razorpaySignature: z.string().min(10),
});

export const menuItemSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(280),
  category: z.enum(CATEGORIES),
  basePrice: z.number().int().min(29).max(5000),
  veg: z.boolean(),
  spicy: z.number().int().min(0).max(3).default(0),
  tags: z.array(z.string().trim().min(1).max(20)).max(8).default([]),
  available: z.boolean().default(true),
  stock: z.number().int().min(0).max(9999).default(50),
  calories: z.number().int().min(0).max(5000).default(0),
  image: z.string().trim().max(200).optional(),
  accent: z.string().trim().max(20).optional(),
});

export const menuItemUpdateSchema = menuItemSchema.partial();

export const couponSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(3, 'At least 3 characters')
    .max(24)
    .regex(/^[A-Z0-9]+$/, 'Letters and numbers only'),
  description: z.string().trim().min(3).max(160),
  type: z.enum(['PERCENT', 'FLAT']),
  value: z.number().int().min(1).max(5000),
  minSubtotal: z.number().int().min(0).max(10_000).default(0),
  maxDiscount: z.number().int().min(0).max(5000).nullable().optional(),
  active: z.boolean().default(true),
  expiresAt: z.string().datetime().nullable().optional(),
  usageLimit: z.number().int().min(0).max(100_000).optional(),
});

export const couponUpdateSchema = couponSchema.partial();

export const stockUpdateSchema = z.object({
  menuItemId: z.string().min(1).optional(),
  toppingId: z.string().min(1).optional(),
  delta: z.number().int().min(-999).max(999),
  reason: z.string().trim().max(120).optional(),
});

export const toppingSchema = z.object({
  name: z.string().trim().min(2).max(40),
  type: z.enum(TOPPING_TYPES),
  price: z.number().int().min(0).max(500),
  stock: z.number().int().min(0).max(9999),
  available: z.boolean(),
});

export const roleUpdateSchema = z.object({
  role: z.enum(ROLES),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(500).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(9),
});

export const menuQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(60).optional(),
  category: z.enum(['all', ...CATEGORIES]).default('all'),
  diet: z.enum(['all', 'veg', 'nonveg']).default('all'),
  sort: z.enum(['popular', 'price-asc', 'price-desc', 'rating']).default('popular'),
  maxPrice: z.coerce.number().int().min(0).max(5000).optional(),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type AddressInput = z.infer<typeof addressSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type MenuItemInput = z.infer<typeof menuItemSchema>;
export type CouponInput = z.infer<typeof couponSchema>;
