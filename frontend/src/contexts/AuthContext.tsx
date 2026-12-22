import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../services/api';
import { isSupabaseConfigured, supabase } from '../services/supabase';
import { AuthUser } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  dataMode: 'supabase' | 'local_demo';
  aiConfigured: boolean;
  aiModel: string;
  loginWithDemo: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (fullName: string, email: string, password: string, department: string) => Promise<string>;
  sendPasswordReset: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [dataMode, setDataMode] = useState<'supabase' | 'local_demo'>('local_demo');
  const [aiConfigured, setAiConfigured] = useState(false);
  const [aiModel, setAiModel] = useState('gemini-3.8-flash');

  const refreshSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await api.me();
      setUser(res.user);
      setDataMode(res.dataMode);
      setAiConfigured(res.aiConfigured);
      setAiModel(res.aiModel);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const loginWithDemo = useCallback(async () => {
    const res = await api.createDemoSession();
    setStoredToken(res.token);
    setUser(res.user);
    setDataMode(res.dataMode);
    await refreshSession();
  }, [refreshSession]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      if (!supabase || !isSupabaseConfigured) {
        throw new Error(
          'Supabase Authentication is not yet configured in this deployment. Please use "Try Demo Mode" to explore the full app immediately.'
        );
      }
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.session) {
        throw new Error(error?.message || 'Invalid email or password.');
      }
      setStoredToken(data.session.access_token);
      await refreshSession();
    },
    [refreshSession]
  );

  const registerWithEmail = useCallback(
    async (fullName: string, email: string, password: string, department: string) => {
      if (!supabase || !isSupabaseConfigured) {
        throw new Error(
          'Supabase Authentication is not yet configured. Use "Try Demo Mode" to explore all features without an account.'
        );
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName, department, role: 'coordinator' },
        },
      });
      if (error) throw new Error(error.message);
      if (data.session) {
        setStoredToken(data.session.access_token);
        await refreshSession();
        return 'Account created and signed in.';
      }
      return 'Verification email sent. Please check your inbox to activate your account.';
    },
    [refreshSession]
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!supabase || !isSupabaseConfigured) {
      throw new Error(
        'Password reset requires Supabase Auth to be configured. Use "Try Demo Mode" to access the workspace.'
      );
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) throw new Error(error.message);
  }, []);

  const logout = useCallback(async () => {
    if (supabase && user && !user.isDemo) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Ignore signout error
      }
    }
    setStoredToken(null);
    setUser(null);
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        dataMode,
        aiConfigured,
        aiModel,
        loginWithDemo,
        loginWithEmail,
        registerWithEmail,
        sendPasswordReset,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

