import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { supabase, isSupabaseConfigured, OperationType, handleSupabaseError } from '../services/supabase';
import {
  setActiveSessionUser,
  syncUserCloudData,
  setProfileReadyPromise,
  clearUserLocalCaches,
  DEFAULT_REMINDER_PREFS,
  DEFAULT_LEADERBOARD_PREFS,
  getDetectedTimezone,
  fetchReminderPreferences,
  updateReminderPreferences,
  updateDisplayName,
  fetchLeaderboardPreferences,
  updateLeaderboardPreferences,
} from '../services/api';

const AuthContext = createContext(null);
const OAUTH_RETURN_HASH_KEY = 'pod_oauth_return_hash';

function normalizeAuthUser(supabaseUser) {
  if (!supabaseUser) return null;
  const meta = supabaseUser.user_metadata || {};
  const email = (supabaseUser.email || '').trim().slice(0, 254);
  const displayName = (
    meta.full_name ||
    meta.name ||
    email.split('@')[0] ||
    'Operator'
  )
    .trim()
    .slice(0, 120) || 'Operator';
  const photoURL = (meta.avatar_url || meta.picture || '').trim().slice(0, 500);
  return {
    uid: supabaseUser.id,
    displayName,
    email,
    photoURL,
    emailVerified: Boolean(supabaseUser.email_confirmed_at),
  };
}

function consumeOAuthReturnRoute() {
  if (typeof window === 'undefined') return;
  try {
    // Strip leftover ?code= / ?state= query params after PKCE exchange
    const url = new URL(window.location.href);
    let urlChanged = false;
    if (url.searchParams.has('code')) {
      url.searchParams.delete('code');
      urlChanged = true;
    }
    if (url.searchParams.has('state')) {
      url.searchParams.delete('state');
      urlChanged = true;
    }
    const savedHash = sessionStorage.getItem(OAUTH_RETURN_HASH_KEY);
    if (savedHash) {
      sessionStorage.removeItem(OAUTH_RETURN_HASH_KEY);
      if (savedHash.startsWith('#/')) {
        url.hash = savedHash;
        urlChanged = true;
      }
    }
    if (urlChanged) {
      window.history.replaceState({}, document.title, url.toString());
    }
  } catch {
    // ignore storage/history access errors
  }
}

async function ensureUserProfileRow(normalized) {
  if (!supabase || !normalized?.uid || !normalized.emailVerified || !normalized.email) {
    return normalized?.displayName || 'Operator';
  }
  const path = `profiles/${normalized.uid}`;
  let opType = OperationType.GET;
  try {
    const { data: existing, error: selectErr } = await supabase
      .from('profiles')
      .select('id, display_name, email, photo_url')
      .eq('id', normalized.uid)
      .maybeSingle();

    if (selectErr) throw selectErr;

    if (!existing) {
      opType = OperationType.CREATE;
      const { error: insertErr } = await supabase.from('profiles').insert({
        id: normalized.uid,
        display_name: normalized.displayName,
        email: normalized.email,
        photo_url: normalized.photoURL,
      });
      if (insertErr && insertErr.code !== '23505') throw insertErr;
      return normalized.displayName;
    }

    // Preserve user-customized display_name across sign-ins; only sync email & photo_url from Google
    const patch = {};
    if (existing.email !== normalized.email) patch.email = normalized.email;
    if ((existing.photo_url || '') !== normalized.photoURL) patch.photo_url = normalized.photoURL;
    if (!existing.display_name) patch.display_name = normalized.displayName;

    if (Object.keys(patch).length > 0) {
      opType = OperationType.UPDATE;
      const { error: updateErr } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', normalized.uid);
      if (updateErr) throw updateErr;
    }

    return existing.display_name || normalized.displayName;
  } catch (error) {
    try {
      handleSupabaseError(error, opType, path);
    } catch {
      // Structured error logged; keep auth state active
    }
    return normalized.displayName;
  }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [authLoading, setAuthLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState('idle'); // 'idle' | 'syncing' | 'synced' | 'error'
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [reminderPrefs, setReminderPrefs] = useState(() => ({
    ...DEFAULT_REMINDER_PREFS,
    reminderTimezone: getDetectedTimezone(),
    loading: false,
  }));
  const [leaderboardPrefs, setLeaderboardPrefs] = useState(() => ({
    ...DEFAULT_LEADERBOARD_PREFS,
    loading: false,
  }));

  // Deduplicates concurrent cloud syncs
  const syncInFlightRef = useRef({ uid: null, promise: null });

  // Clean up legacy plaintext localStorage accounts if present
  useEffect(() => {
    try {
      localStorage.removeItem('op_accounts');
      localStorage.removeItem('op_user');
    } catch {
      // ignore storage access issues
    }
  }, []);

  const runCloudSync = useCallback((normalized) => {
    if (!normalized?.uid || !isSupabaseConfigured) return Promise.resolve();

    if (syncInFlightRef.current.promise && syncInFlightRef.current.uid === normalized.uid) {
      return syncInFlightRef.current.promise;
    }

    const syncPromise = (async () => {
      setSyncStatus('syncing');
      try {
        const profilePromise = ensureUserProfileRow(normalized);
        setProfileReadyPromise(profilePromise);
        const effectiveDisplayName = await profilePromise;
        if (effectiveDisplayName && effectiveDisplayName !== normalized.displayName) {
          const updatedUser = { ...normalized, displayName: effectiveDisplayName };
          setActiveSessionUser(updatedUser);
          setUser((prev) => (prev && prev.uid === normalized.uid ? updatedUser : prev));
        }
        const [res, prefs, lbPrefs] = await Promise.all([
          syncUserCloudData(),
          fetchReminderPreferences(),
          fetchLeaderboardPreferences(),
        ]);
        if (prefs) {
          setReminderPrefs({ ...prefs, loading: false });
        }
        if (lbPrefs) {
          setLeaderboardPrefs({ ...lbPrefs, loading: false });
        }
        if (res?.synced) {
          setSyncStatus('synced');
          setLastSyncedAt(res.syncedAt);
        } else {
          setSyncStatus('idle');
        }
      } catch {
        setSyncStatus('error');
      } finally {
        if (syncInFlightRef.current.promise === syncPromise) {
          syncInFlightRef.current = { uid: null, promise: null };
        }
      }
    })();

    syncInFlightRef.current = { uid: normalized.uid, promise: syncPromise };
    return syncPromise;
  }, []);

  useEffect(() => {
    if (!supabase) {
      setActiveSessionUser(null);
      setAuthReady(true);
      return undefined;
    }

    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const normalized = normalizeAuthUser(data?.session?.user || null);
        setActiveSessionUser(normalized);
        setUser(normalized);
        setAuthReady(true);
        if (normalized) {
          consumeOAuthReturnRoute();
          runCloudSync(normalized);
        }
      })
      .catch(() => {
        if (!active) return;
        setActiveSessionUser(null);
        setAuthReady(true);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      const normalized = normalizeAuthUser(session?.user || null);
      setActiveSessionUser(normalized);
      setUser(normalized);
      setAuthReady(true);

      if (normalized) {
        if (event === 'SIGNED_IN') {
          consumeOAuthReturnRoute();
        }
        if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
          runCloudSync(normalized);
        }
      } else {
        setSyncStatus('idle');
        setLastSyncedAt(null);
        setReminderPrefs({
          ...DEFAULT_REMINDER_PREFS,
          reminderTimezone: getDetectedTimezone(),
          loading: false,
        });
        setLeaderboardPrefs({
          ...DEFAULT_LEADERBOARD_PREFS,
          loading: false,
        });
      }
    });

    return () => {
      active = false;
      listener?.subscription?.unsubscribe();
    };
  }, [runCloudSync]);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) {
      return {
        ok: false,
        message: 'SUPABASE IS NOT CONFIGURED. SET VITE_SUPABASE_URL AND VITE_SUPABASE_ANON_KEY IN .ENV.LOCAL.',
      };
    }

    setAuthLoading(true);
    try {
      // Preserve current HashRouter route across full-page OAuth redirect
      try {
        sessionStorage.setItem(OAUTH_RETURN_HASH_KEY, window.location.hash || '#/settings');
      } catch {
        // ignore storage errors
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });

      if (error) {
        return { ok: false, message: error.message || 'GOOGLE SIGN-IN FAILED.' };
      }
      return { ok: true, redirecting: true };
    } catch (error) {
      return {
        ok: false,
        message: error?.message || 'SIGN-IN FAILED. PLEASE TRY AGAIN.',
      };
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthLoading(true);
    try {
      if (supabase) {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      }
      clearUserLocalCaches();
      setActiveSessionUser(null);
      setProfileReadyPromise(Promise.resolve());
      setUser(null);
      setSyncStatus('idle');
      setLastSyncedAt(null);
      setReminderPrefs({
        ...DEFAULT_REMINDER_PREFS,
        reminderTimezone: getDetectedTimezone(),
        loading: false,
      });
      setLeaderboardPrefs({
        ...DEFAULT_LEADERBOARD_PREFS,
        loading: false,
      });
      return { ok: true };
    } catch (error) {
      return { ok: false, message: error?.message || 'SIGN-OUT FAILED.' };
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const manualSync = useCallback(async () => {
    if (!user) return;
    await runCloudSync(user);
  }, [user, runCloudSync]);

  const refreshReminderPrefs = useCallback(async () => {
    if (!user?.uid) return;
    setReminderPrefs((prev) => ({ ...prev, loading: true }));
    const prefs = await fetchReminderPreferences();
    setReminderPrefs({ ...prefs, loading: false });
  }, [user]);

  const saveReminderPrefs = useCallback(async (nextPrefs) => {
    if (!user?.uid) return { ok: false, error: 'NOT_SIGNED_IN' };
    setReminderPrefs((prev) => ({ ...prev, loading: true }));
    const result = await updateReminderPreferences(nextPrefs);
    if (result?.ok && result.prefs) {
      setReminderPrefs({ ...result.prefs, loading: false });
    } else {
      setReminderPrefs((prev) => ({ ...prev, loading: false }));
    }
    return result;
  }, [user]);

  const saveDisplayName = useCallback(async (nextName) => {
    if (!user?.uid) return { ok: false, error: 'NOT_SIGNED_IN' };
    const result = await updateDisplayName(nextName);
    if (result?.ok && result.displayName) {
      const updatedUser = { ...user, displayName: result.displayName };
      setActiveSessionUser(updatedUser);
      setUser(updatedUser);
    }
    return result;
  }, [user]);

  const refreshLeaderboardPrefs = useCallback(async () => {
    if (!user?.uid) return;
    setLeaderboardPrefs((prev) => ({ ...prev, loading: true }));
    const prefs = await fetchLeaderboardPreferences();
    setLeaderboardPrefs({ ...prefs, loading: false });
  }, [user]);

  const saveLeaderboardPrefs = useCallback(async (patch = {}) => {
    if (!user?.uid) return { ok: false, error: 'NOT_SIGNED_IN' };
    setLeaderboardPrefs((prev) => ({ ...prev, loading: true }));
    const result = await updateLeaderboardPreferences(patch);
    if (result?.ok && result.prefs) {
      setLeaderboardPrefs({ ...result.prefs, loading: false });
    } else {
      setLeaderboardPrefs((prev) => ({ ...prev, loading: false }));
    }
    return result;
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        authLoading,
        syncStatus,
        lastSyncedAt,
        reminderPrefs,
        leaderboardPrefs,
        saveReminderPrefs,
        refreshReminderPrefs,
        saveDisplayName,
        saveLeaderboardPrefs,
        refreshLeaderboardPrefs,
        signInWithGoogle,
        logout,
        manualSync,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
