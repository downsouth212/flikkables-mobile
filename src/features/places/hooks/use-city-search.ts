import { useEffect, useState } from 'react';

import type { City } from '@/features/game/types/game';
import { CITIES } from '@/features/game/utils/cities';
import { placesApi } from '@/features/places/utils/places-api';

function localMatches(q: string) {
  const key = q.toLowerCase();
  return CITIES.filter((c) => `${c.name} ${c.country}`.toLowerCase().includes(key)).slice(0, 10);
}

/** Search any town or city worldwide, like a map search. Waits for a short pause in typing. */
export function useCitySearch(query: string) {
  const q = query.trim();
  const [cities, setCities] = useState<City[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (q.length < 2) {
      setCities([]);
      setSearching(false);
      return;
    }
    let live = true;
    setSearching(true);
    const timer = setTimeout(() => {
      placesApi
        .cities(q)
        .then((r) => (live ? setCities(r.cities) : undefined))
        .catch(() => (live ? setCities(localMatches(q)) : undefined))
        .finally(() => (live ? setSearching(false) : undefined));
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q]);

  return { cities, searching };
}

export const cityKey = (c: City) => `${c.name}|${c.region ?? ''}|${c.country}|${c.lat.toFixed(3)}`;
export const citySubtitle = (c: City) => [c.region, c.country].filter(Boolean).join(', ');
