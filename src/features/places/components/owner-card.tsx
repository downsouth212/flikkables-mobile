import { Button, Spinner, useToast } from 'heroui-native';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Presets } from 'react-native-pulsar';

import { pressHaptic } from '@/components/pressable';
import { useGameStore } from '@/features/game/store/game-store';
import { useRemote } from '@/features/places/hooks/use-remote';
import { placesApi } from '@/features/places/utils/places-api';

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-1 items-center gap-0.5 rounded-xl bg-background p-3">
      <Text className="text-lg font-bold text-foreground">{value}</Text>
      <Text className="text-xs text-muted">{label}</Text>
    </View>
  );
}

export function OwnerCardView({ userID }: { userID: string }) {
  const { data: owner, loading, failed } = useRemote(userID, (id) => placesApi.owner(id).then((r) => r.owner));
  const myID = useGameStore((st) => st.profile?.user_id ?? null);
  const { toast } = useToast();
  const [like, setLike] = useState<{ likes: number; liked: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const toggleLike = async (current: { likes: number; liked: boolean }) => {
    pressHaptic();
    const on = !current.liked;
    setBusy(true);
    setLike({ likes: current.likes + (on ? 1 : -1), liked: on });
    try {
      setLike(await placesApi.like(userID, on));
      if (on) Presets.System.notificationSuccess();
    } catch (err) {
      setLike(current);
      toast.show({ label: err instanceof Error ? err.message : 'Could not save your like.', variant: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <View className="items-center py-6">
        <Spinner />
      </View>
    );
  }
  if (failed || !owner) return <Text className="text-sm text-muted">Couldn’t load this player. Try again in a bit.</Text>;
  const current = like ?? { likes: owner.likes ?? 0, liked: owner.liked ?? false };
  const likeLabel = `${current.liked ? '❤️' : '🤍'} ${current.likes.toLocaleString('en-US')} ${current.likes === 1 ? 'like' : 'likes'}`;

  return (
    <View className="gap-3">
      <View className="items-center gap-0.5">
        <Text className="text-xl font-bold text-foreground">{owner.display_name}</Text>
        <Text className="text-sm text-muted">🌍 {owner.country ?? owner.home_name}</Text>
      </View>
      <View className="flex-row gap-2">
        <Stat label="Flikkables" value={owner.flikkables.toLocaleString('en-US')} />
        <Stat label="Total km" value={owner.total_km.toLocaleString('en-US')} />
        <Stat label="Rank" value={owner.rank ? `#${owner.rank}` : '–'} />
      </View>
      {owner.user_id === myID ? (
        <Text className="text-center text-sm font-semibold text-foreground">{likeLabel}</Text>
      ) : (
        <Button size="sm" variant={current.liked ? 'secondary' : 'primary'} isDisabled={busy} onPress={() => toggleLike(current)}>
          <Button.Label>{current.liked ? `${likeLabel} · Liked` : `${likeLabel} · Like this card`}</Button.Label>
        </Button>
      )}
      {owner.rank ? (
        <Text className="text-center text-xs text-muted">
          #{owner.rank} of {owner.players} on the all-time Flikkrs leaderboard
        </Text>
      ) : null}
    </View>
  );
}
