import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Presets } from 'react-native-pulsar';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Image } from '@/components/image';
import { durations, easings, springs } from '@/lib/motion';

const LOGO = require('@/assets/images/flikkables-logo.png');
const EMOJIS = ['✈️', '🌍', '🧳', '✨'];
const LOGO_HEIGHT = 60;
const LOGO_WIDTH = Math.round((LOGO_HEIGHT * 341) / 192);

interface Burst {
  id: number;
  items: { emoji: string; x: number; rise: number; delay: number }[];
}

function Floater({ emoji, x, rise, delay }: { emoji: string; x: number; rise: number; delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    const timer = setTimeout(() => t.set(withTiming(1, { duration: durations.burst, easing: easings.enter })), delay);
    return () => clearTimeout(timer);
  }, [t, delay]);
  const style = useAnimatedStyle(() => ({
    opacity: t.get() === 0 ? 0 : 1 - t.get(),
    transform: [{ translateY: -rise * t.get() }, { translateX: x * t.get() * 0.4 }, { scale: 0.7 + t.get() * 0.5 }],
  }));
  return (
    <Animated.View pointerEvents="none" className="absolute" style={[{ left: LOGO_WIDTH / 2 + x - 10, top: LOGO_HEIGHT / 2 - 10 }, style]}>
      <Text className="text-lg">{emoji}</Text>
    </Animated.View>
  );
}

/** The Home header wordmark: springs in once, and wobbles with a burst of travel emojis when tapped or flicked. */
export function HomeLogo() {
  const reduced = useReducedMotion();
  const scale = useSharedValue(reduced ? 1 : 0.9);
  const tilt = useSharedValue(0);
  const [bursts, setBursts] = useState<Burst[]>([]);

  useEffect(() => {
    scale.set(withSpring(1, springs.settle));
  }, [scale]);

  const play = () => {
    Presets.System.impactLight();
    if (!reduced) {
      const w = { duration: durations.wobble, easing: easings.move };
      tilt.set(withSequence(withTiming(-8, w), withTiming(7, w), withTiming(-4, w), withTiming(2, w), withTiming(0, w)));
      scale.set(withSequence(withTiming(1.06, { duration: durations.wobble, easing: easings.enter }), withSpring(1, springs.settle)));
    }
    const id = Date.now();
    const items = EMOJIS.map((emoji, i) => ({ emoji, x: (i - 1.5) * 26 + (Math.random() * 12 - 6), rise: 60 + Math.random() * 30, delay: i * 60 }));
    setBursts((b) => [...b.slice(-2), { id, items }]);
    setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), durations.burst + 400);
  };

  const tap = Gesture.Tap().onEnd(() => {
    scheduleOnRN(play);
  });
  const flick = Gesture.Pan()
    .minDistance(12)
    .onEnd(() => {
      scheduleOnRN(play);
    });
  const gesture = Gesture.Exclusive(flick, tap);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }, { rotate: `${tilt.get()}deg` }] }));

  return (
    <GestureDetector gesture={gesture}>
      <View accessible accessibilityRole="button" accessibilityLabel="Flikkables" style={{ width: LOGO_WIDTH, height: LOGO_HEIGHT }}>
        <Animated.View style={style}>
          <Image source={LOGO} contentFit="contain" style={{ width: LOGO_WIDTH, height: LOGO_HEIGHT }} />
        </Animated.View>
        {bursts.map((b) => b.items.map((it, i) => <Floater key={`${b.id}-${i}`} {...it} />))}
      </View>
    </GestureDetector>
  );
}
