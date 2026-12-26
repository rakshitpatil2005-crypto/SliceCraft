import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { MenuItem } from '@shared/types';
import { api, errorMessage } from '@/lib/api';
import { queryKeys, useFavorites, useMe } from '@/lib/query';
import { toast } from '@/store/toast';

export function useFavoriteToggle() {
  const { data: me } = useMe();
  const user = me?.user ?? null;
  const favoritesQuery = useFavorites(Boolean(user));
  const favorites = favoritesQuery.data?.items ?? [];
  const client = useQueryClient();

  const isFavorite = useCallback((menuItemId: string) => favorites.includes(menuItemId), [favorites]);

  const toggle = useCallback(
    async (item: MenuItem) => {
      if (!user) {
        toast.info('Sign in to save favourites', 'Create an account in 20 seconds — your cart is safe.');
        return;
      }
      const currentlySaved = favorites.includes(item.id);
      const next = currentlySaved ? favorites.filter((id) => id !== item.id) : [...favorites, item.id];
      client.setQueryData(queryKeys.favorites, { items: next });
      try {
        if (currentlySaved) {
          await api(`/favorites/${item.id}`, { method: 'DELETE' });
          toast.info('Removed from favourites', item.name);
        } else {
          await api(`/favorites/${item.id}`, { method: 'POST' });
          toast.success('Saved to favourites', `${item.name} is in your list.`);
        }
      } catch (error) {
        client.setQueryData(queryKeys.favorites, { items: favorites });
        toast.error('Could not update favourites', errorMessage(error));
      }
    },
    [client, favorites, user],
  );

  return { favorites, isFavorite, toggle, canFavorite: Boolean(user), loading: favoritesQuery.isLoading };
}
