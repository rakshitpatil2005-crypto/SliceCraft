import { Router } from 'express';
import { addressSchema } from '@shared/validation';
import type { Address } from '@shared/types';
import { requireAuth } from '../auth';
import { asyncHandler, conflict, notFound, parse } from '../http';
import { getStore } from '../store';
import type { AddressRecord } from '../store/types';

export const profileRouter = Router();

const toAddressDTO = (address: AddressRecord): Address => ({
  id: address.id,
  label: address.label,
  name: address.name,
  phone: address.phone,
  house: address.house,
  street: address.street,
  area: address.area,
  city: address.city,
  pincode: address.pincode,
  landmark: address.landmark,
});

profileRouter.use(requireAuth);

profileRouter.get(
  '/addresses',
  asyncHandler(async (req, res) => {
    const addresses = await getStore().listAddresses(req.user!.id);
    res.json({ items: addresses.map(toAddressDTO) });
  }),
);

profileRouter.post(
  '/addresses',
  asyncHandler(async (req, res) => {
    const input = parse(addressSchema, req.body);
    const store = getStore();
    const existing = await store.listAddresses(req.user!.id);
    if (existing.length >= 8) throw conflict('You can save up to 8 addresses. Delete one first.');
    const address = await store.createAddress(req.user!.id, input);
    res.status(201).json({ address: toAddressDTO(address) });
  }),
);

profileRouter.delete(
  '/addresses/:id',
  asyncHandler(async (req, res) => {
    const removed = await getStore().deleteAddress(req.params.id, req.user!.id);
    if (!removed) throw notFound('Address not found');
    res.json({ ok: true });
  }),
);

profileRouter.get(
  '/favorites',
  asyncHandler(async (req, res) => {
    const store = getStore();
    const ids = await store.listFavorites(req.user!.id);
    res.json({ items: ids });
  }),
);

profileRouter.post(
  '/favorites/:menuItemId',
  asyncHandler(async (req, res) => {
    const store = getStore();
    const item = await store.findMenuItem(req.params.menuItemId);
    if (!item) throw notFound('Menu item not found');
    await store.addFavorite(req.user!.id, item.id);
    res.status(201).json({ items: await store.listFavorites(req.user!.id) });
  }),
);

profileRouter.delete(
  '/favorites/:menuItemId',
  asyncHandler(async (req, res) => {
    const store = getStore();
    await store.removeFavorite(req.user!.id, req.params.menuItemId);
    res.json({ items: await store.listFavorites(req.user!.id) });
  }),
);
