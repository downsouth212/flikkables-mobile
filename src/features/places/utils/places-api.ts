import type { City } from '@/features/game/types/game';
import type { CityInfo, OwnerCard } from '@/features/places/types/places';
import { apiDelete, apiGet, apiPost } from '@/utils/api';

export const placesApi = {
  owner: (userID: string) => apiGet<{ owner: OwnerCard }>(`/game/owners/${encodeURIComponent(userID)}`),
  like: (userID: string, on: boolean) =>
    (on ? apiPost : apiDelete)<{ likes: number; liked: boolean }>(`/game/owners/${encodeURIComponent(userID)}/like`, {}),
  cities: (q: string) => apiGet<{ cities: City[] }>(`/game/cities?q=${encodeURIComponent(q)}`),
  city: (place: string) => apiGet<{ city: CityInfo }>(`/game/city?place=${encodeURIComponent(place)}`),
};
