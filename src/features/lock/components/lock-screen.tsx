import { Button } from 'heroui-native';
import { Text, View } from 'react-native';

import { pressHaptic } from '@/components/pressable';
import { Fonts } from '@/constants/theme';

export function LockScreen({ checking, onUnlock }: { checking: boolean; onUnlock: () => void }) {
  return (
    <View className="absolute inset-0 items-center justify-center gap-4 bg-background px-8">
      <Text className="text-6xl">🔒</Text>
      <Text className="text-3xl text-foreground" style={{ fontFamily: Fonts?.display }}>
        Flikkables is locked
      </Text>
      <Text className="text-center text-base text-muted">Use Face ID, your fingerprint or your phone passcode to keep playing.</Text>
      <Button
        isDisabled={checking}
        onPress={() => {
          pressHaptic();
          onUnlock();
        }}
      >
        <Button.Label>Unlock</Button.Label>
      </Button>
    </View>
  );
}
