import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { authClient } from '@/lib/auth';
import { confirmDelete } from '@/lib/confirm';
import { useGameStore } from '@/features/game/store/game-store';
import { useSettingsStore } from '@/features/settings/store/settings-store';
import { gameApi } from '@/features/game/utils/game-api';
import { useLockStore } from '@/features/lock/store/lock-store';
import { canLockDevice, unlockWithDevice } from '@/features/lock/utils/unlock';

export function useAccountScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const profile = useGameStore((s) => s.profile);
  const role = useGameStore((s) => s.role);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const [error, setError] = useState<string | null>(null);
  const appLock = useSettingsStore((s) => s.appLock);
  const setAppLockSetting = useSettingsStore((s) => s.setAppLock);
  const setLocked = useLockStore((s) => s.setLocked);

  const setAppLock = async (on: boolean) => {
    setError(null);
    if (!on) {
      setAppLockSetting(false);
      return;
    }
    if (!(await canLockDevice())) {
      setError('Set up Face ID, a fingerprint or a passcode on your phone first.');
      return;
    }
    if (!(await unlockWithDevice('Turn on App lock'))) return;
    setLocked(false);
    setAppLockSetting(true);
  };

  const deleteAccount = () =>
    confirmDelete({
      title: 'Delete your account?',
      message: 'Your Flikkables, journeys and stamps are deleted for good. Other players won’t see them again.',
      confirmLabel: 'Delete account',
      onConfirm: async () => {
        try {
          await gameApi.deleteMe();
          await authClient.deleteUser();
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Couldn’t delete your account.');
          return;
        }
        await signOut();
      },
    });

  return {
    email: user?.email ?? '',
    profile,
    role,
    error,
    appLock,
    setAppLock,
    setTheme,
    signOut: () => void signOut(),
    deleteAccount,
    openAdmin: () => router.push('/admin'),
  };
}
