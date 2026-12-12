import { Canvas, Circle, RadialGradient, vec } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Image } from '@/components/image';
import { AuthColors } from '@/constants/theme';
import { durations, easings } from '@/lib/motion';

const LOGO = require('@/assets/images/flikkables-logo-large.png');
const LOGO_WIDTH = 250;
const LOGO_HEIGHT = Math.round((LOGO_WIDTH * 439) / 780);
const GLOW_W = 340;
const GLOW_H = 240;
const FLOAT = 4;

/** The welcome logo: a soft purple glow behind it, floating gently up and down. */
export function FloatingLogo() {
  const reduced = useReducedMotion();
  const y = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    const t = { duration: durations.float, easing: easings.move };
    y.set(withSequence(withTiming(-FLOAT, { ...t, duration: durations.float / 2 }), withRepeat(withSequence(withTiming(FLOAT, t), withTiming(-FLOAT, t)), -1)));
    return () => cancelAnimation(y);
  }, [reduced, y]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));

  return (
    <View className="items-center justify-center" style={{ height: GLOW_H }} accessible accessibilityRole="image" accessibilityLabel="Flikkables: send them on adventures!">
      <Canvas pointerEvents="none" style={{ position: 'absolute', width: GLOW_W, height: GLOW_H }}>
        <Circle cx={GLOW_W / 2} cy={GLOW_H / 2} r={GLOW_W / 2}>
          <RadialGradient c={vec(GLOW_W / 2, GLOW_H / 2)} r={GLOW_W / 2} colors={[AuthColors.glow, AuthColors.glowEdge]} />
        </Circle>
      </Canvas>
      <Animated.View style={style}>
        <Image source={LOGO} contentFit="contain" style={{ width: LOGO_WIDTH, height: LOGO_HEIGHT }} />
      </Animated.View>
    </View>
  );
}
