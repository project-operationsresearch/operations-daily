import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, googleProvider, OperationType, handleFirestoreError } from '../services/firebase';
import {
  syncUserCloudData,
  setProfileReadyPromise,
  clearUserLocalCaches,
  DEFAULT_REMINDER_PREFS,
  getDetectedTimezone,
  fetchReminderPreferences,
  updateReminderPreferences,
} from '../services/api';

const AuthContext = createContext(null);

function normalizeAuthUser(firebaseUser) {
  if (!firebaseUser) return null;
  const displayName = (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Operator')
    .trim()
    .slice(0, 120) || 'Operator';
  return {
    uid: firebaseUser.uid,
    displayName,
    email: (firebaseUser.email || '').trim().slice(0, 254),
    photoURL: (firebaseUser.photoURL || '').trim().slice(0, 500),
    emailVerified: Boolean(firebaseUser.emailVerified),
  };
}

async function ensureUserProfileDoc(normalized) {
  if (!normalized?.uid || !normalized.emailVerified || !normalized.email) return;
  const userRef = doc(db, 'users', normalized.uid);
  const path = `users/${normalized.uid}`;
  let opType = OperationType.GET;
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      opType = OperationType.CREATE;
      await setDoc(userRef, {
        uid: normalized.uid,
        displayName: normalized.displayName,
        email: normalized.email,
        photoURL: normalized.photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = snap.data() || {};
      const profileUnchanged =
        existing.displayName === normalized.displayName &&
        existing.email === normalized.email &&
        (existing.photoURL || '') === normalized.photoURL;

      // Skip no-op writes to avoid redundant quota usage and unnecessary updates
      if (!profileUnchanged) {
        opType = OperationType.UPDATE;
        await updateDoc(userRef, {
          displayName: normalized.displayName,
          email: normalized.email,
          photoURL: normalized.photoURL,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    try {
      handleFirestoreError(error, opType, path);
    } catch {
      // Structured error logged; keep auth state active
    }
  }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState('idle'); // 'idle' | 'syncing' | 'synced' | 'error'
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [reminderPrefs, setReminderPrefs] = useState(() => ({
    ...DEFAULT_REMINDER_PREFS,
    reminderTimezone: getDetectedTimezone(),
    loading: false,
  }));

  // Deduplicates concurrent cloud syncs (e.g., signInWithPopup + onAuthStateChanged firing together)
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
    if (!normalized?.uid) return Promise.resolve();

    if (syncInFlightRef.current.promise && syncInFlightRef.current.uid === normalized.uid) {
      return syncInFlightRef.current.promise;
    }

    const syncPromise = (async () => {
      setSyncStatus('syncing');
      try {
        const profilePromise = ensureUserProfileDoc(normalized);
        setProfileReadyPromise(profilePromise);
        await profilePromise;
        const [res, prefs] = await Promise.all([
          syncUserCloudData(),
          fetchReminderPreferences(),
        ]);
        if (prefs) {
          setReminderPrefs({ ...prefs, loading: false });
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
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      const normalized = normalizeAuthUser(firebaseUser);
      setUser(normalized);
      setAuthReady(true);
      if (normalized) {
        await runCloudSync(normalized);
      } else {
        setSyncStatus('idle');
        setLastSyncedAt(null);
        setReminderPrefs({
          ...DEFAULT_REMINDER_PREFS,
          reminderTimezone: getDetectedTimezone(),
          loading: false,
        });
      }
    });
    return () => unsubscribe();
  }, [runCloudSync]);

  const signInWithGoogle = useCallback(async () => {
    setAuthLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const normalized = normalizeAuthUser(result.user);
      setUser(normalized);
      await runCloudSync(normalized);
      return { ok: true, user: normalized };
    } catch (error) {
      let message = 'SIGN-IN FAILED. PLEASE TRY AGAIN.';
      if (error?.code === 'auth/popup-closed-by-user') {
        message = 'GOOGLE SIGN-IN POPUP WAS CLOSED BEFORE COMPLETION.';
      } else if (error?.code === 'auth/popup-blocked') {
        message = 'POPUP BLOCKED BY BROWSER. PLEASE ALLOW POPUPS FOR THIS SITE.';
      } else if (error?.code === 'auth/network-request-failed') {
        message = 'NETWORK ERROR. CHECK YOUR CONNECTION AND RETRY.';
      } else if (error?.message) {
        message = error.message;
      }
      return { ok: false, message };
    } finally {
      setAuthLoading(false);
    }
  }, [runCloudSync]);

  const logout = useCallback(async () => {
    setAuthLoading(true);
    try {
      await signOut(auth);
      clearUserLocalCaches();
      setProfileReadyPromise(Promise.resolve());
      setUser(null);
      setSyncStatus('idle');
      setLastSyncedAt(null);
      setReminderPrefs({
        ...DEFAULT_REMINDER_PREFS,
        reminderTimezone: getDetectedTimezone(),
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

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        authLoading,
        syncStatus,
        lastSyncedAt,
        reminderPrefs,
        saveReminderPrefs,
        refreshReminderPrefs,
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
