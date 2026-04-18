/**
 * useBiometric — Face ID / fingerprint authentication
 *
 * Used for:
 * - Confirming high-value wallet sends
 * - Account deletion confirmation
 * - App lock (biometric re-auth on foreground)
 */
import { useState, useEffect, useCallback } from 'react';
import * as LocalAuthentication from 'expo-local-authentication';

export type BiometricType = 'fingerprint' | 'face' | 'iris' | 'none';

interface UseBiometricReturn {
  /** True if the device has enrolled biometrics */
  isAvailable: boolean;
  /** The strongest biometric type supported */
  biometricType: BiometricType;
  /** True while authentication prompt is showing */
  isAuthenticating: boolean;
  /** Last authentication result */
  lastResult: 'idle' | 'success' | 'failed' | 'cancelled';
  /** Prompt biometric auth. Returns true on success. */
  authenticate: (reason?: string) => Promise<boolean>;
}

export function useBiometric(): UseBiometricReturn {
  const [isAvailable, setIsAvailable] = useState(false);
  const [biometricType, setBiometricType] = useState<BiometricType>('none');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [lastResult, setLastResult] = useState<'idle' | 'success' | 'failed' | 'cancelled'>(
    'idle'
  );

  useEffect(() => {
    async function check() {
      const compatible = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();

      if (!compatible || !enrolled) {
        setIsAvailable(false);
        setBiometricType('none');
        return;
      }

      setIsAvailable(true);

      const types = await LocalAuthentication.supportedAuthenticationTypesAsync();

      if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
        setBiometricType('face');
      } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
        setBiometricType('fingerprint');
      } else if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) {
        setBiometricType('iris');
      }
    }

    check();
  }, []);

  const authenticate = useCallback(
    async (
      reason = 'Confirm your identity to continue'
    ): Promise<boolean> => {
      if (!isAvailable) return false;

      setIsAuthenticating(true);
      setLastResult('idle');

      try {
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: reason,
          cancelLabel: 'Cancel',
          disableDeviceFallback: false, // allow PIN fallback
          fallbackLabel: 'Use Passcode',
        });

        if (result.success) {
          setLastResult('success');
          return true;
        }

        if (result.error === 'user_cancel' || result.error === 'system_cancel') {
          setLastResult('cancelled');
        } else {
          setLastResult('failed');
        }

        return false;
      } catch {
        setLastResult('failed');
        return false;
      } finally {
        setIsAuthenticating(false);
      }
    },
    [isAvailable]
  );

  return {
    isAvailable,
    biometricType,
    isAuthenticating,
    lastResult,
    authenticate,
  };
}

// ── Biometric label helper ─────────────────────────────────────────────────────

export function biometricLabel(type: BiometricType): string {
  switch (type) {
    case 'face':
      return 'Face ID';
    case 'fingerprint':
      return 'Fingerprint';
    case 'iris':
      return 'Iris Scan';
    default:
      return 'Passcode';
  }
}
