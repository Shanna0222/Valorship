import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from './AuthContext';

export type Portal = 'parent' | 'student';

interface PortalContextValue {
  portal: Portal;
  isStudentPortal: boolean;
  /** Switch portals directly (caller handles PIN check when leaving student portal). */
  setPortal: (portal: Portal) => void;
  /** Whether a parent PIN is set for exiting the student portal. */
  hasPin: boolean;
  /** Set/change the 4-digit parent PIN. Returns error message or null. */
  setPin: (pin: string) => string | null;
  clearPin: () => void;
  verifyPin: (pin: string) => boolean;
}

const PortalContext = createContext<PortalContextValue | undefined>(undefined);

/**
 * NOTE: the PIN is a kid-lock, not security. It is stored only as a simple
 * hash in this browser's localStorage, per account. Anyone with the parent
 * login (or browser storage access) can bypass it — its job is just to keep
 * a child in the student portal during school time.
 */
function hashPin(pin: string, salt: string): string {
  let h1 = 0xdeadbeef ^ salt.length;
  let h2 = 0x41c6ce57 ^ pin.length;
  const input = `${salt}:${pin}:valorship`;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

function portalKey(userId: string | undefined): string {
  return userId ? `valorship:portal:${userId}` : 'valorship:portal';
}
function pinKey(userId: string | undefined): string {
  return userId ? `valorship:parent-pin:${userId}` : 'valorship:parent-pin';
}

export function PortalProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [portal, setPortalState] = useState<Portal>('parent');
  const [pinHash, setPinHash] = useState<string | null>(null);

  // Restore persisted portal + PIN whenever the signed-in account changes.
  useEffect(() => {
    try {
      const stored = localStorage.getItem(portalKey(user?.id));
      setPortalState(stored === 'student' ? 'student' : 'parent');
      setPinHash(localStorage.getItem(pinKey(user?.id)));
    } catch {
      setPortalState('parent');
      setPinHash(null);
    }
  }, [user?.id]);

  const setPortal = useCallback(
    (next: Portal) => {
      setPortalState(next);
      try {
        localStorage.setItem(portalKey(user?.id), next);
      } catch {
        /* session-only */
      }
    },
    [user?.id],
  );

  const setPin = useCallback(
    (pin: string): string | null => {
      if (!/^\d{4}$/.test(pin)) return 'PIN must be exactly 4 digits.';
      const hash = hashPin(pin, user?.id ?? 'valorship');
      setPinHash(hash);
      try {
        localStorage.setItem(pinKey(user?.id), hash);
      } catch {
        return 'Could not save the PIN in this browser.';
      }
      return null;
    },
    [user?.id],
  );

  const clearPin = useCallback(() => {
    setPinHash(null);
    try {
      localStorage.removeItem(pinKey(user?.id));
    } catch {
      /* ignore */
    }
  }, [user?.id]);

  const verifyPin = useCallback(
    (pin: string) => pinHash !== null && hashPin(pin, user?.id ?? 'valorship') === pinHash,
    [pinHash, user?.id],
  );

  const value = useMemo<PortalContextValue>(
    () => ({
      portal,
      isStudentPortal: portal === 'student',
      setPortal,
      hasPin: pinHash !== null,
      setPin,
      clearPin,
      verifyPin,
    }),
    [portal, setPortal, pinHash, setPin, clearPin, verifyPin],
  );

  return <PortalContext.Provider value={value}>{children}</PortalContext.Provider>;
}

export function usePortal(): PortalContextValue {
  const ctx = useContext(PortalContext);
  if (!ctx) throw new Error('usePortal must be used within PortalProvider');
  return ctx;
}
