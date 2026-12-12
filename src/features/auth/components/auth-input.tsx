import { Input } from 'heroui-native';
import { type ComponentProps, type Ref, useState } from 'react';
import type { TextInput } from 'react-native';

import { AuthColors } from '@/constants/theme';

type AuthInputProps = ComponentProps<typeof Input> & { ref?: Ref<TextInput> };

/** A sign-in field: rounded, a quiet purple border, and a pink-purple glow while typing. */
export function AuthInput({ onFocus, onBlur, style, ...rest }: AuthInputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <Input
      {...rest}
      className="leading-none"
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={[
        {
          borderRadius: 14,
          borderWidth: 1,
          paddingHorizontal: 16,
          borderColor: focused ? AuthColors.focus : AuthColors.border,
          boxShadow: focused ? `0 0 14px ${AuthColors.glow}` : undefined,
        },
        style,
      ]}
    />
  );
}
