import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

/** Face ID, Touch ID or fingerprint, falling back to the phone's own passcode. */
export async function unlockWithDevice(reason: string) {
  if (Platform.OS === 'web') return true;
  const hasAny = (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
  if (!hasAny) return true;
  const result = await LocalAuthentication.authenticateAsync({ promptMessage: reason, disableDeviceFallback: false });
  return result.success;
}

/** Whether this phone has Face ID, a fingerprint or at least a passcode to lock with. */
export async function canLockDevice() {
  if (Platform.OS === 'web') return false;
  return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
}
