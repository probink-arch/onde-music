import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import {
  changeAccountPassword,
  cloudAvailable,
  deleteCloudAccount,
  fetchSession,
  loginAccount,
  logoutAccount,
  registerAccount,
  requestReset,
  resetAccountPassword,
  updateAccount,
} from '@/lib/cloud-api';
import { clearSessionToken, loadSessionToken, saveSessionToken } from '@/lib/session-store';
import type { CloudUser } from '@/types/music';

type AuthContextValue = {
  ready: boolean;
  user: CloudUser | null;
  token: string | null;
  cloudReady: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, username: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (patch: { username?: string; avatarUrl?: string }) => Promise<void>;
  changePassword: (currentPassword: string, nextPassword: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  forgotPassword: (email: string) => Promise<{ message: string; resetToken?: string; emailConfigured: boolean }>;
  resetPassword: (token: string, nextPassword: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<CloudUser | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const stored = await loadSessionToken();
        if (!stored || !cloudAvailable()) {
          if (mounted) setReady(true);
          return;
        }
        const session = await fetchSession(stored);
        if (!mounted) return;
        setToken(stored);
        setUser(session.user);
      } catch {
        await clearSessionToken();
      } finally {
        if (mounted) setReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      user,
      token,
      cloudReady: cloudAvailable(),
      login: async (email, password) => {
        const session = await loginAccount(email, password);
        await saveSessionToken(session.token);
        setToken(session.token);
        setUser(session.user);
      },
      register: async (email, password, username) => {
        const session = await registerAccount(email, password, username);
        await saveSessionToken(session.token);
        setToken(session.token);
        setUser(session.user);
      },
      logout: async () => {
        if (token) await logoutAccount(token).catch(() => undefined);
        await clearSessionToken();
        setToken(null);
        setUser(null);
      },
      updateProfile: async (patch) => {
        if (!token) throw new Error('Connexion requise.');
        const next = await updateAccount(token, patch);
        setUser(next.user);
      },
      changePassword: async (currentPassword, nextPassword) => {
        if (!token) throw new Error('Connexion requise.');
        await changeAccountPassword(token, currentPassword, nextPassword);
        await clearSessionToken();
        setToken(null);
        setUser(null);
      },
      deleteAccount: async () => {
        if (!token) throw new Error('Connexion requise.');
        await deleteCloudAccount(token);
        await clearSessionToken();
        setToken(null);
        setUser(null);
      },
      forgotPassword: (email) => requestReset(email),
      resetPassword: async (resetToken, nextPassword) => {
        await resetAccountPassword(resetToken, nextPassword);
      },
    }),
    [ready, token, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
