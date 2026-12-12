import { Input } from 'heroui-native';
import { type ComponentProps, type Ref, useState } from 'react';
import { type TextInput, View } from 'react-native';

import { AuthColors } from '@/constants/theme';

type AuthInputProps = Omit<ComponentProps<typeof Input>, 'style' | 'className'> & { ref?: Ref<TextInput> };

/** A sign-in field: rounded, a quiet purple border, and a pink-purple glow while typing. */
export function AuthInput({ onFocus, onBlur, ...rest }: AuthInputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View
      className="bg-field"
      style={{
        borderRadius: 14,
        borderWidth: 1,
        borderColor: focused ? AuthColors.focus : AuthColors.border,
        boxShadow: focused ? `0 0 14px ${AuthColors.glow}` : 'none',
      }}
    >
      <Input
        {...rest}
        className="leading-none border-0 bg-transparent shadow-none px-4"
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
      />
    </View>
  );
}
