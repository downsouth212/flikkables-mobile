import { Text, View } from 'react-native';

export const PET_TAPS = 10;

/** The happiness pill under a Flikkable in a scene; while it is being petted it counts taps toward the next heart. */
export function HeartMeter({ value, taps = 0 }: { value: number; taps?: number }) {
  const petting = taps > 0 && taps < PET_TAPS;
  return (
    <View className="flex-row items-center gap-1 rounded-full bg-shade/70 px-2 py-0.5">
      <Text className="text-xs">{petting ? '💗' : '❤️'}</Text>
      <Text className="text-xs font-bold text-white">{petting ? `${taps}/${PET_TAPS}` : `${value}/5`}</Text>
    </View>
  );
}
