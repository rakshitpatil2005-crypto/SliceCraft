import { Router } from 'express';
import { buildSlots } from '@shared/slots';
import { menuQuerySchema } from '@shared/validation';
import type { MenuItem, Paginated, Topping } from '@shared/types';
import type { MenuItemRecord } from '../store/types';
import { optionalAuth } from '../auth';
import { asyncHandler, notFound, parse } from '../http';
import { getStore } from '../store';
import { CATEGORY_LABELS } from '@shared/constants';

export const menuRouter = Router();

export const toMenuItemDTO = (item: MenuItemRecord): MenuItem => ({
  id: item.id,
  slug: item.slug,
  name: item.name,
  description: item.description,
  category: item.category,
  basePrice: item.basePrice,
  image: item.image,
  accent: item.accent,
  veg: item.veg,
  spicy: item.spicy,
  tags: item.tags,
  available: item.available && item.stock > 0,
  stock: item.stock,
  calories: item.calories,
  rating: item.rating,
  ratingCount: item.ratingCount,
});

menuRouter.get(
  '/menu',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const query = parse(menuQuerySchema, req.query);
    const store = getStore();
    const all = (await store.listMenuItems()).map(toMenuItemDTO);

    let filtered = all;
    if (query.category !== 'all') filtered = filtered.filter((item) => item.category === query.category);
    if (query.diet !== 'all') filtered = filtered.filter((item) => (query.diet === 'veg' ? item.veg : !item.veg));
    if (query.maxPrice) filtered = filtered.filter((item) => item.basePrice <= query.maxPrice!);
    if (query.search) {
      const needle = query.search.toLowerCase();
      filtered = filtered.filter(
        (item) =>
          item.name.toLowerCase().includes(needle) ||
          item.description.toLowerCase().includes(needle) ||
          item.tags.some((tag) => tag.toLowerCase().includes(needle)),
      );
    }

    switch (query.sort) {
      case 'price-asc':
        filtered = [...filtered].sort((a, b) => a.basePrice - b.basePrice);
        break;
      case 'price-desc':
        filtered = [...filtered].sort((a, b) => b.basePrice - a.basePrice);
        break;
      case 'rating':
        filtered = [...filtered].sort((a, b) => b.rating - a.rating);
        break;
      default:
        filtered = [...filtered].sort(
          (a, b) => Number(b.available) - Number(a.available) || b.ratingCount - a.ratingCount,
        );
    }

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
    const page = Math.min(query.page, totalPages);
    const start = (page - 1) * query.pageSize;
    const items = filtered.slice(start, start + query.pageSize);

    const body: Paginated<MenuItem> & { categories: { id: string; label: string; count: number }[] } = {
      items,
      page,
      pageSize: query.pageSize,
      total,
      totalPages,
      categories: (Object.keys(CATEGORY_LABELS) as (keyof typeof CATEGORY_LABELS)[]).map((category) => ({
        id: category,
        label: CATEGORY_LABELS[category],
        count: all.filter((item) => item.category === category).length,
      })),
    };
    res.json(body);
  }),
);

menuRouter.get(
  '/menu/recommended',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const store = getStore();
    const all = (await store.listMenuItems()).map(toMenuItemDTO);
    const available = all.filter((item) => item.available);

    if (!req.user) {
      res.json({ items: [...available].sort((a, b) => b.rating - a.rating).slice(0, 6), reason: 'Top rated by our kitchen' });
      return;
    }

    const orders = await store.listOrdersByUser(req.user.id, 20);
    const orderedIds = new Set(orders.flatMap((order) => order.items.map((line) => line.menuItemId)));
    const categoryScore = new Map<string, number>();
    for (const order of orders) {
      for (const line of order.items) {
        const item = all.find((candidate) => candidate.id === line.menuItemId);
        if (!item) continue;
        categoryScore.set(item.category, (categoryScore.get(item.category) ?? 0) + line.quantity);
      }
    }
    if (!orders.length) {
      res.json({ items: [...available].sort((a, b) => b.rating - a.rating).slice(0, 6), reason: 'Top rated by our kitchen' });
      return;
    }

    const scored = available
      .map((item) => ({
        item,
        score:
          (categoryScore.get(item.category) ?? 0) * 2 +
          (orderedIds.has(item.id) ? 1 : 0) +
          item.rating / 5,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((entry) => entry.item);

    res.json({ items: scored, reason: 'Picked from what you loved before' });
  }),
);

menuRouter.get(
  '/menu/:slug',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const store = getStore();
    const item = await store.findMenuItemBySlug(req.params.slug);
    if (!item) throw notFound('That pizza is not on the menu');
    const related = (await store.listMenuItems())
      .filter((candidate) => candidate.category === item.category && candidate.id !== item.id)
      .slice(0, 4)
      .map(toMenuItemDTO);
    res.json({ item: toMenuItemDTO(item), related });
  }),
);

menuRouter.get(
  '/toppings',
  asyncHandler(async (_req, res) => {
    const store = getStore();
    const toppings = await store.listToppings();
    const body: Topping[] = toppings.map((topping) => ({
      id: topping.id,
      name: topping.name,
      type: topping.type,
      price: topping.price,
      stock: topping.stock,
      available: topping.available && topping.stock > 0,
    }));
    res.json({ items: body });
  }),
);

menuRouter.get(
  '/reviews',
  asyncHandler(async (_req, res) => {
    const store = getStore();
    const reviews = await store.reviews(12);
    res.json({
      items: reviews.map((review) => ({
        orderId: review.orderId,
        code: review.code,
        stars: review.stars,
        comment: review.comment,
        customerName: review.customerName,
        createdAt: review.createdAt.toISOString(),
      })),
    });
  }),
);

menuRouter.get(
  '/slots',
  asyncHandler(async (_req, res) => {
    const slots = buildSlots(new Date());
    res.json({ items: slots.filter((slot) => slot.available), all: slots });
  }),
);
