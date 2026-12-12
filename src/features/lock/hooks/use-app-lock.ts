import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useLockStore } from '@/features/lock/store/lock-store';
import { unlockWithDevice } from '@/features/lock/utils/unlock';
import { useSettingsStore } from '@/features/settings/store/settings-store';

// Coming back within this long (a quick app switch) doesn't ask again.
const GRACE_MS = 30_000;

export function useAppLock(signedIn: boolean, loading: boolean) {
  const enabled = useSettingsStore((s) => s.appLock) && signedIn;
  const locked = useLockStore((s) => s.locked);
  const setLocked = useLockStore((s) => s.setLocked);
  const [checking, setChecking] = useState(false);
  const leftAt = useRef<number | null>(null);
  const sawSignedOut = useRef(false);

  const unlock = async () => {
    if (checking) return;
    setChecking(true);
    try {
      if (await unlockWithDevice('Unlock Flikkables')) setLocked(false);
    } finally {
      setChecking(false);
    }
  };

  // Someone who just typed their password in doesn't need to unlock as well.
  useEffect(() => {
    if (!loading && !signedIn) sawSignedOut.current = true;
    if (!signedIn || !sawSignedOut.current) return;
    sawSignedOut.current = false;
    setLocked(false);
  }, [signedIn, loading, setLocked]);

  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') leftAt.current = Date.now();
      if (state !== 'active' || leftAt.current === null) return;
      if (Date.now() - leftAt.current > GRACE_MS) setLocked(true);
      leftAt.current = null;
    });
    return () => sub.remove();
  }, [enabled, setLocked]);

  useEffect(() => {
    if (enabled && locked) void unlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, locked]);

  return { locked: enabled && locked, checking, unlock };
}
