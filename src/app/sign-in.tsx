import { FieldError, Label, TextField } from 'heroui-native';
import { useRef, useState } from 'react';
import { Text, type TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { Segmented } from '@/components/segmented';
import { AuthColors, Fonts } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';
import { AuthInput } from '@/features/auth/components/auth-input';
import { FloatingLogo } from '@/features/auth/components/floating-logo';
import { GradientButton } from '@/features/auth/components/gradient-button';

type Mode = 'Sign in' | 'Create account';

export default function SignInScreen() {
  const { signInWithEmail, signUpWithEmail } = useAuth();
  const [mode, setMode] = useState<Mode>('Create account');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const creating = mode === 'Create account';
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const submit = async () => {
    setError(null);
    if (!email.includes('@')) return setError('Enter your email address.');
    if (password.length < 8) return setError('Use a password of at least 8 characters.');
    if (creating && name.trim().length === 0) return setError('Tell us what to call you.');
    setBusy(true);
    try {
      if (creating) await signUpWithEmail(email.trim(), password, name.trim());
      else await signInWithEmail(email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAwareScrollView
      className="flex-1 bg-background"
      contentContainerClassName="px-5 pt-safe-offset-2 pb-safe-offset-4 gap-6"
      keyboardShouldPersistTaps="handled"
      bottomOffset={200}
    >
      <FloatingLogo />
      <View
        className="flex-row items-center gap-3 rounded-3xl px-4 py-3"
        style={{ backgroundColor: AuthColors.pill, borderWidth: 1, borderColor: AuthColors.pillBorder }}
      >
        <Text className="text-2xl">🌍</Text>
        <Text className="flex-1 text-center text-base text-foreground" style={{ fontFamily: Fonts?.friendly }}>
          Flikk little creatures to real cities around the world. Find the ones that land near you.
        </Text>
        <Text className="text-2xl">✈️</Text>
      </View>
      <Segmented<Mode> values={['Create account', 'Sign in']} value={mode} onChange={setMode} tint={AuthColors.purple} />
      <View className="gap-4">
        {creating ? (
          <TextField>
            <Label>Your name</Label>
            <AuthInput
              value={name}
              onChangeText={setName}
              placeholder="What other players see"
              autoComplete="name"
              textContentType="nickname"
              autoCapitalize="words"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => emailRef.current?.focus()}
            />
          </TextField>
        ) : null}
        <TextField>
          <Label>Email</Label>
          <AuthInput
            ref={emailRef}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            autoCorrect={false}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
        </TextField>
        <TextField isInvalid={error !== null}>
          <Label>Password</Label>
          <AuthInput
            ref={passwordRef}
            value={password}
            onChangeText={setPassword}
            placeholder={creating ? 'At least 8 characters' : 'Your password'}
            secureTextEntry
            autoComplete="password"
            textContentType="password"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            submitBehavior="blurAndSubmit"
            onSubmitEditing={() => void submit()}
          />
          <FieldError>{error ?? ''}</FieldError>
        </TextField>
      </View>
      <GradientButton label={creating ? 'Create Account' : 'Sign In'} busy={busy} onPress={() => void submit()} />
    </KeyboardAwareScrollView>
  );
}
