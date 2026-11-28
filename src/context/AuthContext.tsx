import { Session, User } from '@supabase/supabase-js';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { isSupabaseConfigured, supabase } from '@/services/supabase';
import { ProfileRow, UserPreferencesRow } from '@/types/database';

interface AuthResult {
  ok: boolean;
  error?: string;
  needsEmailConfirmation?: boolean;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: ProfileRow | null;
  preferences: UserPreferencesRow | null;
  isLoading: boolean;
  isConfigured: boolean;
  schemaMissingWarning: string | null;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (
    updates: Partial<
      Pick<
        ProfileRow,
        | 'display_name'
        | 'home_city'
        | 'avatar_url'
        | 'location_sharing_enabled'
        | 'leaderboard_opt_in'
      >
    >
  ) => Promise<AuthResult>;
  updatePreferences: (
    updates: Partial<
      Omit<UserPreferencesRow, 'user_id' | 'updated_at'>
    >
  ) => Promise<AuthResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [preferences, setPreferences] = useState<UserPreferencesRow | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(Boolean(supabase));
  const [schemaMissingWarning, setSchemaMissingWarning] = useState<
    string | null
  >(null);

  const loadUserData = useCallback(async (userId: string) => {
    if (!supabase) return;
    try {
      const [profileRes, prefRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle<ProfileRow>(),
        supabase
          .from('user_preferences')
          .select('*')
          .eq('user_id', userId)
          .maybeSingle<UserPreferencesRow>(),
      ]);

      if (profileRes.error) {
        if (profileRes.error.code === '42P01' || profileRes.error.code === 'PGRST205') {
          setSchemaMissingWarning(
            'Supabase connected, but database migrations have not been applied yet. Run supabase/migrations in SQL Editor.'
          );
        }
      } else {
        setSchemaMissingWarning(null);
        setProfile(profileRes.data ?? null);
      }

      if (!prefRes.error) {
        setPreferences(prefRes.data ?? null);
      }
    } catch {
      // Handled gracefully by leaving profile null until next refresh.
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data.session ?? null);
        if (data.session?.user?.id) {
          void loadUserData(data.session.user.id);
        }
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession ?? null);
        if (nextSession?.user?.id) {
          void loadUserData(nextSession.user.id);
        } else {
          setProfile(null);
          setPreferences(null);
          setSchemaMissingWarning(null);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadUserData]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      if (!supabase) {
        return { ok: false, error: 'Supabase is not configured in .env.' };
      }
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    },
    []
  );

  const signUp = useCallback(
    async (
      email: string,
      password: string,
      displayName: string
    ): Promise<AuthResult> => {
      if (!supabase) {
        return { ok: false, error: 'Supabase is not configured in .env.' };
      }
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { display_name: displayName.trim() || 'BreatheSafe Member' },
        },
      });
      if (error) return { ok: false, error: error.message };
      const needsEmailConfirmation = Boolean(data.user && !data.session);
      return { ok: true, needsEmailConfirmation };
    },
    []
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  }, []);

  const refreshProfile = useCallback(async () => {
    const userId = session?.user?.id;
    if (!userId) return;
    await loadUserData(userId);
  }, [session, loadUserData]);

  const updateProfile = useCallback(
    async (
      updates: Partial<
        Pick<
          ProfileRow,
          | 'display_name'
          | 'home_city'
          | 'avatar_url'
          | 'location_sharing_enabled'
          | 'leaderboard_opt_in'
        >
      >
    ): Promise<AuthResult> => {
      const userId = session?.user?.id;
      if (!supabase || !userId) {
        return { ok: false, error: 'Sign in required to update profile.' };
      }
      const { data, error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', userId)
        .select('*')
        .single<ProfileRow>();
      if (error) return { ok: false, error: error.message };
      setProfile(data);
      return { ok: true };
    },
    [session]
  );

  const updatePreferences = useCallback(
    async (
      updates: Partial<Omit<UserPreferencesRow, 'user_id' | 'updated_at'>>
    ): Promise<AuthResult> => {
      const userId = session?.user?.id;
      if (!supabase || !userId) {
        return { ok: false, error: 'Sign in required to update preferences.' };
      }
      const { data, error } = await supabase
        .from('user_preferences')
        .upsert({ user_id: userId, ...updates })
        .select('*')
        .single<UserPreferencesRow>();
      if (error) return { ok: false, error: error.message };
      setPreferences(data);
      return { ok: true };
    },
    [session]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      preferences,
      isLoading,
      isConfigured: isSupabaseConfigured,
      schemaMissingWarning,
      signIn,
      signUp,
      signOut,
      refreshProfile,
      updateProfile,
      updatePreferences,
    }),
    [
      session,
      profile,
      preferences,
      isLoading,
      schemaMissingWarning,
      signIn,
      signUp,
      signOut,
      refreshProfile,
      updateProfile,
      updatePreferences,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
