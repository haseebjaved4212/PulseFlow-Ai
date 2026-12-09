import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  ensureUserProfileAndSeed,
  updateUserProfilePreferences
} from '../services/firestoreService';
import type { UserProfile } from '../types/domain';
import { getBrowserTimezone } from '../utils/dateUtils';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  profileLoading: boolean;
  authError: string;
  theme: 'dark' | 'light';
  timezone: string;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  toggleTheme: () => Promise<void>;
  updateTimezone: (tz: string) => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function applyDocumentTheme(theme: 'dark' | 'light') {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  try {
    localStorage.setItem('pulseflow_theme', theme);
  } catch {
    // Ignore storage errors in sandboxed frames
  }
}

function getInitialTheme(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem('pulseflow_theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Default dark studio theme
  }
  return 'dark';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [theme, setTheme] = useState<'dark' | 'light'>(getInitialTheme);
  const [timezone, setTimezone] = useState<string>(getBrowserTimezone);

  useEffect(() => {
    applyDocumentTheme(theme);
  }, [theme]);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;
      setUser(firebaseUser);
      setAuthError('');

      if (!firebaseUser) {
        setProfile(null);
        setAuthReady(true);
        setProfileLoading(false);
        return;
      }

      setProfileLoading(true);
      try {
        const ensured = await ensureUserProfileAndSeed({
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName: firebaseUser.displayName || 'Workspace User',
          photoURL: firebaseUser.photoURL || ''
        });
        if (!active) return;
        setProfile(ensured);
        setTheme(ensured.theme);
        setTimezone(ensured.timezone || getBrowserTimezone());
      } catch (err) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : 'Unable to initialize your workspace profile.';
        setAuthError(msg);
      } finally {
        if (active) {
          setProfileLoading(false);
          setAuthReady(true);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signInWithGoogle = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in window was closed before completing authentication.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Browser blocked the sign-in popup. Please allow popups for this site and try again.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Google sign-in failed. Please try again.');
      }
    }
  };

  const signOutUser = async () => {
    setAuthError('');
    try {
      await signOut(auth);
      setProfile(null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-out failed.');
    }
  };

  const toggleTheme = async () => {
    const next: 'dark' | 'light' = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (user) {
      try {
        await updateUserProfilePreferences(user.uid, { theme: next });
        setProfile((prev) => (prev ? { ...prev, theme: next } : prev));
      } catch {
        // Theme still updated locally
      }
    }
  };

  const updateTimezone = async (tz: string) => {
    setTimezone(tz);
    if (user) {
      await updateUserProfilePreferences(user.uid, { timezone: tz });
      setProfile((prev) => (prev ? { ...prev, timezone: tz } : prev));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        profileLoading,
        authError,
        theme,
        timezone,
        signInWithGoogle,
        signOutUser,
        toggleTheme,
        updateTimezone,
        clearAuthError: () => setAuthError('')
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
