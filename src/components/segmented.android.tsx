import { Host, SegmentedButton, SingleChoiceSegmentedButtonRow, Text } from '@expo/ui/jetpack-compose';
import { useThemeColor } from 'heroui-native';

type SegmentedProps<T extends string> = {
  values: readonly T[];
  value: T;
  onChange: (value: T) => void;
  labels?: readonly string[];
};

/** Android: Compose segmented buttons, the selected one filled with the accent and its label in the accent foreground. */
export function Segmented<T extends string>({ values, value, onChange, labels }: SegmentedProps<T>) {
  const [accent, accentForeground, foreground] = useThemeColor(['accent', 'accent-foreground', 'foreground']);
  const names = labels ?? values;
  const colors = { activeContainerColor: accent, activeContentColor: accentForeground, inactiveContentColor: foreground };
  return (
    <Host matchContents={{ vertical: true }}>
      <SingleChoiceSegmentedButtonRow>
        {values.map((v, i) => (
          <SegmentedButton key={v} selected={v === value} onClick={() => onChange(v)} colors={colors}>
            <SegmentedButton.Label>
              <Text color={v === value ? accentForeground : foreground}>{names[i] ?? v}</Text>
            </SegmentedButton.Label>
          </SegmentedButton>
        ))}
      </SingleChoiceSegmentedButtonRow>
    </Host>
  );
}
