import { Spinner } from 'heroui-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Text } from 'react-native';

import { Pressable } from '@/components/pressable';
import { AuthColors, Fonts } from '@/constants/theme';

interface GradientButtonProps {
  label: string;
  busy: boolean;
  onPress: () => void;
}

/** The welcome screen's main action: a purple-to-coral pill with a little plane. */
export function GradientButton({ label, busy, onPress }: GradientButtonProps) {
  return (
    <Pressable onPress={onPress} isDisabled={busy} accessibilityRole="button" accessibilityLabel={label} style={{ borderRadius: 16, boxShadow: `0 6px 22px ${AuthColors.glow}` }}>
      <LinearGradient
        colors={[AuthColors.purple, AuthColors.coral]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 16, height: 56, alignItems: 'center', justifyContent: 'center' }}
      >
        {busy ? <Spinner color="white" /> : <Text className="text-lg text-white" style={{ fontFamily: Fonts?.friendlyBold }}>{`✈️ ${label}`}</Text>}
      </LinearGradient>
    </Pressable>
  );
}
