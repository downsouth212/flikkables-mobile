import { useEffect } from 'react';
import { Text } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Pressable } from '@/components/pressable';
import { durations, easings } from '@/lib/motion';

interface FallingTreatProps {
  emoji: string;
  x: number;
  height: number;
  onCatch: () => void;
  onMiss: () => void;
  /** Called as the treat passes the Flikkable's row; true means it landed in its mouth. */
  isCaught: (x: number) => boolean;
}

export const CATCH_LINE = 90;

export function FallingTreat({ emoji, x, height, onCatch, onMiss, isCaught }: FallingTreatProps) {
  const y = useSharedValue(-48);

  useEffect(() => {
    y.set(withTiming(height, { duration: durations.fall, easing: easings.linear }));
    const atRow = (durations.fall * (height - CATCH_LINE + 48)) / (height + 48);
    const check = setTimeout(() => {
      if (isCaught(x)) onCatch();
    }, atRow);
    const t = setTimeout(onMiss, durations.fall);
    return () => {
      clearTimeout(check);
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));

  return (
    <Animated.View style={[{ position: 'absolute', left: `${x}%`, top: 0 }, style]}>
      <Pressable onPress={onCatch} accessibilityLabel={`Catch ${emoji}`}>
        <Text className="text-4xl">{emoji}</Text>
      </Pressable>
    </Animated.View>
  );
}
