import { Text, View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { cn } from '@/lib/cn';
import type { Rarity } from '@/features/game/types/game';
import { RARITY_LABEL } from '@/features/game/utils/rarity';

const OPTIONS: (Rarity | 'random')[] = ['random', 'common', 'uncommon', 'rare', 'epic', 'legendary'];

/** Which rarity a new batch of Flikkstars gets, or a random one each. */
export function RarityPicker({ value, onChange }: { value: Rarity | 'random'; onChange: (v: Rarity | 'random') => void }) {
  return (
    <View className="gap-2">
      <Text className="text-sm font-medium text-foreground">Rarity</Text>
      <View className="flex-row flex-wrap gap-2">
        {OPTIONS.map((v) => {
          const label = v === 'random' ? '🎲 Random' : RARITY_LABEL[v];
          return (
            <Pressable key={v} onPress={() => onChange(v)} accessibilityLabel={`Rarity ${label}`}>
              <View className={cn('rounded-full border px-3 py-1.5', v === value ? 'border-accent bg-accent' : 'border-border bg-surface')}>
                <Text className={cn('text-xs font-semibold', v === value ? 'text-accent-foreground' : 'text-foreground')}>{label}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
