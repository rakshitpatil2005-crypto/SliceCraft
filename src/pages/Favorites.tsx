import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useFavorites, useMe, useMenu } from '@/lib/query';
import { useFavoriteToggle } from '@/hooks/useFavorites';
import { MenuCard } from '@/components/menu/MenuCard';
import { Button } from '@/components/ui/primitives';
import { CardGridSkeleton, EmptyState, ErrorState } from '@/components/ui/feedback';
import { Reveal } from '@/components/motion';

export default function Favorites() {
  const { data: me } = useMe();
  const user = me?.user ?? null;
  const favoritesQuery = useFavorites(Boolean(user));
  const { data: menu, isLoading, isError, error, refetch } = useMenu({ pageSize: 48 });
  const favorites = useFavoriteToggle();

  if (!user) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={<Heart className="mx-auto h-9 w-9 text-muted" />}
          title="Sign in to see your favourites"
          description="Tap the heart on any pizza to save it for later."
          action={
            <Link to="/login?next=/favorites">
              <Button>Sign in</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const ids = favoritesQuery.data?.items ?? [];
  const items = (menu?.items ?? []).filter((item) => ids.includes(item.id));

  return (
    <div className="container-page py-10">
      <header className="mb-6">
        <p className="eyebrow mb-1">Saved for later</p>
        <h1 className="text-3xl font-extrabold">Your favourites</h1>
        <p className="mt-1 text-sm text-muted">{ids.length} saved item{ids.length === 1 ? '' : 's'}</p>
      </header>

      {isLoading ? (
        <CardGridSkeleton count={3} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Heart className="mx-auto h-9 w-9 text-muted" />}
          title="No favourites yet"
          description="Tap the heart icon on any dish and it will show up here for quick reordering."
          action={
            <Link to="/menu">
              <Button size="sm">Browse the menu</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, index) => (
            <Reveal key={item.id} delay={index * 0.04}>
              <MenuCard
                item={item}
                isFavorite
                canFavorite
                onToggleFavorite={favorites.toggle}
              />
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
