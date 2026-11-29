'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authUser } from '../lib/login';
import type { AuthUser } from '../types';
import { useRouter } from 'next/navigation';

type AuthContextValue = {
  user: AuthUser | null;
  isLoading: boolean;
  error: string | null;
  signIn: (user: AuthUser) => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    let isCurrent = true;
    const token = localStorage.getItem('token');

    if (!token) {
      setIsLoading(false);
      return () => {
        isCurrent = false;
      };
    }

    authUser(token)
      .then((authenticatedUser) => {
        if (isCurrent) setUser(authenticatedUser);
      })
      .catch((requestError: unknown) => {
        if (!isCurrent) return;

        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setError(requestError instanceof Error ? requestError.message : 'Unable to verify your session.');
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  const signIn = useCallback((authenticatedUser: AuthUser) => {
    setUser(authenticatedUser);
    setError(null);
    setIsLoading(false);
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setError(null);
    router.push('/');
  }, [router]);

  const value = useMemo(
    () => ({ user, isLoading, error, signIn, signOut }),
    [user, isLoading, error, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
