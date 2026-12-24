import { db, auth, OperationType, handleFirestoreError } from './firebase';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  getDocs,
  collection,
  query,
  where,
  orderBy,
  limit,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { CHALLENGE_KEYS, getDayKey, isCurrentDailyDate } from './dailyChallengesService';
import {
  VALID_VISUAL_MODULES,
  VALID_VISUAL_SOURCES,
  resolveVisualCourse,
  buildVisualAutoDescription,
} from './visual/visualModulesRegistry';
import { clearUserNotificationState } from './notificationService';

/**
 * api.js — Storage & Cloud Synchronization Service for Operations Daily
 * Handles user-scoped Firestore persistence when authenticated via Google Sign-In,
 * with seamless localStorage fallback for guest sessions.
 */

export { CHALLENGE_KEYS };

const SOLVE_HISTORY_KEY = 'operations_daily_solve_history';
const VISUALS_HISTORY_KEY = 'operations_daily_visuals_history';
const RATINGS_KEY = 'operations_daily_ratings';
export const CHALLENGE_UPDATED_EVENT = 'operations-daily:challenge-updated';

export function notifyChallengeHistoryUpdated() {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(CHALLENGE_UPDATED_EVENT));
  }
}

let profileReadyPromise = Promise.resolve();
export function setProfileReadyPromise(promise) {
  profileReadyPromise = Promise.resolve(promise).catch(() => {});
}

export function clearUserLocalCaches() {
  try {
    localStorage.removeItem(SOLVE_HISTORY_KEY);
    localStorage.removeItem(VISUALS_HISTORY_KEY);
    localStorage.removeItem(RATINGS_KEY);
    Object.values(CHALLENGE_KEYS).forEach((key) => {
      if (key) localStorage.removeItem(key);
    });
  } catch {
    // ignore storage access errors
  }
  clearUserNotificationState();
  notifyChallengeHistoryUpdated();
}
const VALID_SOLVE_TYPES = new Set([
  'LP', 'IP', 'SA', 'SENSITIVITY', 'TP', 'AS', 'SR', 'NF', 'PS',
  'DP', 'QT', 'MC', 'IC', 'DA', 'DT', 'GT', 'GP', 'NLP', 'AHP',
  'ST', 'FL', 'LY', 'FC', 'CB', 'LQ', 'SS',
]);
const VALID_CHALLENGE_TYPES = new Set([
  'LP', 'IP', 'SA', 'SP',
  'OR2_DP', 'OR2_ST', 'OR2_DG', 'OR2_NL',
  'OM_ST', 'OM_FL', 'OM_LY', 'OM_FC', 'OM_CB', 'OM_LQ',
]);

function getAuthenticatedUid() {
  const user = auth.currentUser;
  if (user && user.uid && user.emailVerified) {
    return user.uid;
  }
  return null;
}

function sanitizeId(raw) {
  return String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
}

/* ── Native Firestore Map/List Converters (Zero JSON.stringify) ── */

function containsArray(val) {
  if (Array.isArray(val)) return true;
  if (val && typeof val === 'object' && !(val instanceof Date)) {
    for (const v of Object.values(val)) {
      if (containsArray(v)) return true;
    }
  }
  return false;
}

/**
 * Converts arbitrary JS objects/nested arrays into native Firestore Maps and 1D Lists
 * without using JSON.stringify. Any nested array is stored as a native Map `{ __nestedList: true, entries: { '0': ..., '1': ... } }`.
 */
function toFirestoreNative(val, insideArray = false) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val !== 'object') return val;
  if (val instanceof Date) return val.toISOString();

  if (Array.isArray(val)) {
    if (insideArray || val.some((item) => containsArray(item))) {
      const entries = {};
      val.forEach((item, idx) => {
        if (item !== undefined) {
          entries[String(idx)] = toFirestoreNative(item, false);
        }
      });
      return { __nestedList: true, entries };
    }
    return val
      .filter((item) => item !== undefined)
      .map((item) => toFirestoreNative(item, true));
  }

  const res = {};
  for (const [k, v] of Object.entries(val)) {
    if (v === undefined) continue;
    res[k] = toFirestoreNative(v, insideArray);
  }
  return res;
}

/**
 * Restores native Firestore Map-encoded nested lists back into standard JS arrays.
 */
function fromFirestoreNative(val) {
  if (val === null || val === undefined) return val;
  if (typeof val !== 'object') return val;
  if (typeof val.toDate === 'function') {
    return val.toDate().toISOString();
  }

  if (val.__nestedList === true && val.entries && typeof val.entries === 'object') {
    return Object.keys(val.entries)
      .sort((a, b) => Number(a) - Number(b))
      .map((k) => fromFirestoreNative(val.entries[k]));
  }

  if (Array.isArray(val)) {
    return val.map((item) => fromFirestoreNative(item));
  }

  const res = {};
  for (const [k, v] of Object.entries(val)) {
    res[k] = fromFirestoreNative(v);
  }
  return res;
}

/* ── Solver History ── */

function getRecordSortKey(item) {
  const numId = Number(item?.id);
  if (Number.isFinite(numId) && numId > 0) return numId;
  const parsedTime = item?.createdAt ? Date.parse(item.createdAt) : NaN;
  return Number.isFinite(parsedTime) ? parsedTime : 0;
}

export function getSolveHistory() {
  try {
    const raw = localStorage.getItem(SOLVE_HISTORY_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function clearSolveHistory(allowedTypes = null) {
  const typeSet = allowedTypes
    ? new Set(Array.from(allowedTypes, (t) => String(t).toUpperCase()))
    : null;

  let remaining = [];
  try {
    if (typeSet) {
      remaining = getSolveHistory().filter(
        (h) => !typeSet.has(String(h?.type || 'LP').toUpperCase())
      );
    }
    localStorage.setItem(SOLVE_HISTORY_KEY, JSON.stringify(remaining));
  } catch {
    // ignore localStorage failure
  }

  const uid = getAuthenticatedUid();
  if (!uid) return remaining;

  const path = `users/${uid}/solves`;
  const solvesRef = collection(db, 'users', uid, 'solves');
  const q = query(solvesRef, where('userId', '==', uid), limit(100));

  Promise.resolve(profileReadyPromise)
    .then(() => getDocs(q))
    .then((snapshot) => {
      const docsToDelete = typeSet
        ? snapshot.docs.filter((docSnap) =>
            typeSet.has(String(docSnap.data()?.type || 'LP').toUpperCase())
          )
        : snapshot.docs;
      return Promise.allSettled(
        docsToDelete.map((docSnap) =>
          deleteDoc(doc(db, 'users', uid, 'solves', docSnap.id))
        )
      );
    })
    .catch((error) => {
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch {
        // Non-fatal background sync error logged via handleFirestoreError
      }
    });

  return remaining;
}

export function deleteSolveRecord(recordId) {
  try {
    const cleanId = sanitizeId(recordId);
    const history = getSolveHistory();
    const updated = history.filter((h) => String(h.id) !== String(recordId));
    localStorage.setItem(SOLVE_HISTORY_KEY, JSON.stringify(updated));

    const uid = getAuthenticatedUid();
    if (uid && cleanId) {
      const path = `users/${uid}/solves/${cleanId}`;
      deleteDoc(doc(db, 'users', uid, 'solves', cleanId)).catch((error) => {
        try {
          handleFirestoreError(error, OperationType.DELETE, path);
        } catch {
          // Non-fatal background sync error logged via handleFirestoreError
        }
      });
    }
    return updated;
  } catch (e) {
    console.error('deleteSolveRecord error:', e);
    return getSolveHistory();
  }
}

export async function fetchSolveHistoryFromCloud() {
  const uid = getAuthenticatedUid();
  if (!uid) {
    return getSolveHistory();
  }

  const path = `users/${uid}/solves`;
  try {
    const solvesRef = collection(db, 'users', uid, 'solves');
    let snapshot;
    try {
      const orderedQ = query(solvesRef, where('userId', '==', uid), orderBy('createdAt', 'desc'), limit(100));
      snapshot = await getDocs(orderedQ);
    } catch (orderErr) {
      if (orderErr?.code === 'failed-precondition') {
        const fallbackQ = query(solvesRef, where('userId', '==', uid), limit(100));
        snapshot = await getDocs(fallbackQ);
      } else {
        throw orderErr;
      }
    }
    if (!snapshot.empty) {
      const cloudRecords = snapshot.docs.map((docSnap) => fromFirestoreNative(docSnap.data()));
      const localRecords = getSolveHistory();

      const seen = new Set();
      const merged = [];
      for (const item of [...cloudRecords, ...localRecords]) {
        if (item && item.id && !seen.has(String(item.id))) {
          seen.add(String(item.id));
          merged.push(item);
        }
      }
      merged.sort((a, b) => getRecordSortKey(b) - getRecordSortKey(a));
      const bounded = merged.slice(0, 50);
      localStorage.setItem(SOLVE_HISTORY_KEY, JSON.stringify(bounded));
      return bounded;
    }
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, path);
    } catch {
      // Fall back to local cache gracefully after structured error logging
    }
  }
  return getSolveHistory();
}

export function saveSolveRecord(type = 'LP', details = {}) {
  try {
    const history = getSolveHistory();
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const dateStr = `${pad(now.getMonth() + 1)}/${pad(now.getDate())}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const recordId = sanitizeId(String(Date.now()));
    const normType = VALID_SOLVE_TYPES.has(String(type).toUpperCase())
      ? String(type).toUpperCase()
      : 'LP';

    const localRecord = {
      id: recordId,
      type: normType,
      timestamp: dateStr.slice(0, 40),
      description: `SOLVED ${normType} PROBLEM ${dateStr}`.slice(0, 200),
      details,
      createdAt: now.toISOString(),
    };

    const updated = [localRecord, ...history.filter((h) => h.id !== recordId)].slice(0, 50);
    localStorage.setItem(SOLVE_HISTORY_KEY, JSON.stringify(updated));

    const uid = getAuthenticatedUid();
    if (uid) {
      const path = `users/${uid}/solves/${recordId}`;
      const cloudRecord = {
        id: recordId,
        userId: uid,
        type: normType,
        timestamp: localRecord.timestamp,
        description: localRecord.description,
        details: toFirestoreNative(details || {}),
        createdAt: serverTimestamp(),
      };
      Promise.resolve(profileReadyPromise)
        .then(() => setDoc(doc(db, 'users', uid, 'solves', recordId), cloudRecord))
        .catch((error) => {
          try {
            handleFirestoreError(error, OperationType.CREATE, path);
          } catch {
            // Local copy already saved; structured error reported
          }
        });
    }

    return localRecord;
  } catch (e) {
    console.error('saveSolveRecord error:', e);
  }
}

/* ── Challenge Solve Tracking ── */

export function getChallengeHistory(type = 'LP') {
  const normType = String(type).toUpperCase();
  const key = CHALLENGE_KEYS[normType] || CHALLENGE_KEYS.LP;
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function markChallengeAsSolved(type = 'LP', dateKey, modelSnapshot = {}, options = {}) {
  const normType = VALID_CHALLENGE_TYPES.has(String(type).toUpperCase())
    ? String(type).toUpperCase()
    : 'LP';
  const cleanDateKey = sanitizeId(dateKey).slice(0, 32);
  const key = CHALLENGE_KEYS[normType] || CHALLENGE_KEYS.LP;
  const isLiveSolve =
    typeof options.isLiveSolve === 'boolean'
      ? options.isLiveSolve
      : isCurrentDailyDate(cleanDateKey);

  try {
    const data = getChallengeHistory(normType);
    const localRecord = {
      dateKey: cleanDateKey,
      type: normType,
      solvedAt: new Date().toISOString(),
      isLiveSolve,
      model: modelSnapshot,
    };
    data[cleanDateKey] = localRecord;
    localStorage.setItem(key, JSON.stringify(data));
    notifyChallengeHistoryUpdated();

    const uid = getAuthenticatedUid();
    if (uid && cleanDateKey) {
      const challengeDocId = sanitizeId(`${normType}_${cleanDateKey}`);
      const path = `users/${uid}/challenges/${challengeDocId}`;
      const cloudRecord = {
        dateKey: cleanDateKey,
        userId: uid,
        type: normType,
        solvedAt: serverTimestamp(),
        isLiveSolve,
        model: toFirestoreNative(modelSnapshot || {}),
      };
      Promise.resolve(profileReadyPromise)
        .then(() => setDoc(doc(db, 'users', uid, 'challenges', challengeDocId), cloudRecord))
        .catch((error) => {
          try {
            handleFirestoreError(error, OperationType.WRITE, path);
          } catch {
            // Local copy preserved
          }
        });
    }
  } catch (e) {
    console.error('markChallengeAsSolved error:', e);
  }
}

/**
 * Fetches all 14 challenge tracks in a batched Firestore read,
 * merges & uploads any missing local guest records to Firestore (so guest streaks carry over),
 * persists merged caches locally, and emits a challenge update event.
 */
export async function fetchAllChallengeHistoryFromCloud() {
  const result = {
    LP: getChallengeHistory('LP'),
    IP: getChallengeHistory('IP'),
    SA: getChallengeHistory('SA'),
    SP: getChallengeHistory('SP'),
    OR2_DP: getChallengeHistory('OR2_DP'),
    OR2_ST: getChallengeHistory('OR2_ST'),
    OR2_DG: getChallengeHistory('OR2_DG'),
    OR2_NL: getChallengeHistory('OR2_NL'),
    OM_ST: getChallengeHistory('OM_ST'),
    OM_FL: getChallengeHistory('OM_FL'),
    OM_LY: getChallengeHistory('OM_LY'),
    OM_FC: getChallengeHistory('OM_FC'),
    OM_CB: getChallengeHistory('OM_CB'),
    OM_LQ: getChallengeHistory('OM_LQ'),
  };

  const uid = getAuthenticatedUid();
  if (!uid) {
    return result;
  }

  const localBeforeMerge = {};
  Object.keys(result).forEach((track) => {
    localBeforeMerge[track] = { ...(result[track] || {}) };
  });

  const path = `users/${uid}/challenges`;
  try {
    const challengesRef = collection(db, 'users', uid, 'challenges');
    let snapshot;
    try {
      const orderedQ = query(challengesRef, where('userId', '==', uid), orderBy('solvedAt', 'desc'), limit(400));
      snapshot = await getDocs(orderedQ);
    } catch (orderErr) {
      if (orderErr?.code === 'failed-precondition') {
        const fallbackQ = query(challengesRef, where('userId', '==', uid), limit(400));
        snapshot = await getDocs(fallbackQ);
      } else {
        throw orderErr;
      }
    }

    const cloudDocKeys = new Set();
    if (!snapshot.empty) {
      snapshot.docs.forEach((docSnap) => {
        const item = fromFirestoreNative(docSnap.data());
        const t = String(item?.type || '').toUpperCase();
        if (VALID_CHALLENGE_TYPES.has(t) && item.dateKey) {
          cloudDocKeys.add(`${t}_${item.dateKey}`);
          result[t][item.dateKey] = item;
        }
      });

      Object.keys(result).forEach((track) => {
        try {
          localStorage.setItem(CHALLENGE_KEYS[track], JSON.stringify(result[track]));
        } catch {
          // ignore storage quota errors
        }
      });
    }

    // Upload any local guest challenge solves missing from Firestore (up to 100 per sync)
    const pendingUploads = [];
    for (const [track, trackRecords] of Object.entries(localBeforeMerge)) {
      if (!VALID_CHALLENGE_TYPES.has(track) || !trackRecords) continue;
      for (const [dk, localRec] of Object.entries(trackRecords)) {
        const cleanDateKey = sanitizeId(dk).slice(0, 32);
        if (!cleanDateKey || !localRec || cloudDocKeys.has(`${track}_${cleanDateKey}`)) continue;

        const solvedDt = localRec.solvedAt ? new Date(localRec.solvedAt) : null;
        const inferredLive =
          solvedDt && !Number.isNaN(solvedDt.getTime()) ? getDayKey(solvedDt) === cleanDateKey : false;
        const isLiveSolve = typeof localRec.isLiveSolve === 'boolean' ? localRec.isLiveSolve : inferredLive;

        const challengeDocId = sanitizeId(`${track}_${cleanDateKey}`);
        const cloudRecord = {
          dateKey: cleanDateKey,
          userId: uid,
          type: track,
          solvedAt: serverTimestamp(),
          isLiveSolve,
          model: toFirestoreNative(localRec.model || {}),
        };
        pendingUploads.push(
          Promise.resolve(profileReadyPromise)
            .then(() => setDoc(doc(db, 'users', uid, 'challenges', challengeDocId), cloudRecord))
            .catch(() => {})
        );
        if (pendingUploads.length >= 100) break;
      }
      if (pendingUploads.length >= 100) break;
    }
    if (pendingUploads.length > 0) {
      await Promise.allSettled(pendingUploads);
    }

    notifyChallengeHistoryUpdated();
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, path);
    } catch {
      // Fallback to local caches
    }
  }

  return result;
}

/**
 * Synchronizes user-scoped cloud records (solve history + challenge tracks + visuals history)
 * immediately after Google Sign-In.
 */
export async function syncUserCloudData() {
  const uid = getAuthenticatedUid();
  if (!uid) return { synced: false };

  await Promise.allSettled([
    fetchSolveHistoryFromCloud(),
    fetchAllChallengeHistoryFromCloud(),
    fetchVisualHistoryFromCloud(),
  ]);
  return { synced: true, syncedAt: new Date().toISOString() };
}

/* ── Visuals History ── */

export function getVisualHistory() {
  try {
    const raw = localStorage.getItem(VISUALS_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveVisualRecord({
  moduleId,
  title = '',
  description = '',
  source = 'SAVE',
  config = {},
  statusBadge = '',
  metrics = [],
} = {}) {
  const slug = String(moduleId || '').trim();
  if (!VALID_VISUAL_MODULES.has(slug)) {
    return null;
  }

  try {
    const history = getVisualHistory();
    const safeConfig = config && typeof config === 'object' ? config : {};
    const course = resolveVisualCourse(slug, safeConfig);
    const rawSource = String(source || 'SAVE').toUpperCase();
    const normSource = VALID_VISUAL_SOURCES.has(rawSource) ? rawSource : 'SAVE';

    const latest = history[0];
    if (
      latest &&
      latest.moduleId === slug &&
      latest.course === course &&
      JSON.stringify(latest.config || {}) === JSON.stringify(safeConfig)
    ) {
      return { record: latest, deduplicated: true };
    }

    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const dateStr = `${pad(now.getMonth() + 1)}/${pad(now.getDate())}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const recordId = sanitizeId(String(Date.now()));
    const rawDesc = String(description || '').trim();
    const finalDesc = (
      rawDesc ||
      buildVisualAutoDescription({
        moduleId: slug,
        title,
        config: safeConfig,
        statusBadge,
        metrics,
        timestamp: dateStr,
      })
    ).slice(0, 200);

    const localRecord = {
      id: recordId,
      moduleId: slug,
      course,
      source: normSource,
      timestamp: dateStr.slice(0, 40),
      description: finalDesc,
      config: safeConfig,
      createdAt: now.toISOString(),
    };

    const updated = [localRecord, ...history.filter((h) => h.id !== recordId)].slice(0, 50);
    localStorage.setItem(VISUALS_HISTORY_KEY, JSON.stringify(updated));

    const uid = getAuthenticatedUid();
    if (uid) {
      const path = `users/${uid}/visuals/${recordId}`;
      const cloudRecord = {
        id: recordId,
        userId: uid,
        moduleId: slug,
        course,
        source: normSource,
        timestamp: localRecord.timestamp,
        description: localRecord.description,
        config: toFirestoreNative(safeConfig),
        createdAt: serverTimestamp(),
      };
      Promise.resolve(profileReadyPromise)
        .then(() => setDoc(doc(db, 'users', uid, 'visuals', recordId), cloudRecord))
        .catch((error) => {
          try {
            handleFirestoreError(error, OperationType.CREATE, path);
          } catch {
            // Local copy already saved
          }
        });
    }

    return { record: localRecord, deduplicated: false };
  } catch (e) {
    console.error('saveVisualRecord error:', e);
    return null;
  }
}

export function renameVisualRecord(recordId, nextDescription) {
  const cleanDesc = String(nextDescription || '').trim().slice(0, 200);
  const history = getVisualHistory();
  if (!cleanDesc) return history;

  const cleanId = sanitizeId(recordId);
  const updated = history.map((item) =>
    String(item.id) === String(recordId) ? { ...item, description: cleanDesc } : item
  );
  try {
    localStorage.setItem(VISUALS_HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage errors
  }

  const uid = getAuthenticatedUid();
  if (uid && cleanId) {
    const path = `users/${uid}/visuals/${cleanId}`;
    Promise.resolve(profileReadyPromise)
      .then(() => updateDoc(doc(db, 'users', uid, 'visuals', cleanId), { description: cleanDesc }))
      .catch((error) => {
        try {
          handleFirestoreError(error, OperationType.UPDATE, path);
        } catch {
          // Non-fatal background sync error logged via handleFirestoreError
        }
      });
  }

  return updated;
}

export function deleteVisualRecord(recordId) {
  try {
    const cleanId = sanitizeId(recordId);
    const history = getVisualHistory();
    const updated = history.filter((h) => String(h.id) !== String(recordId));
    localStorage.setItem(VISUALS_HISTORY_KEY, JSON.stringify(updated));

    const uid = getAuthenticatedUid();
    if (uid && cleanId) {
      const path = `users/${uid}/visuals/${cleanId}`;
      deleteDoc(doc(db, 'users', uid, 'visuals', cleanId)).catch((error) => {
        try {
          handleFirestoreError(error, OperationType.DELETE, path);
        } catch {
          // Non-fatal background sync error logged via handleFirestoreError
        }
      });
    }
    return updated;
  } catch (e) {
    console.error('deleteVisualRecord error:', e);
    return getVisualHistory();
  }
}

export function clearVisualHistory(courseFilter = null) {
  const normCourse = courseFilter ? String(courseFilter).toUpperCase() : null;
  let remaining = [];
  try {
    if (normCourse) {
      remaining = getVisualHistory().filter(
        (h) => resolveVisualCourse(h?.moduleId, h?.config) !== normCourse && String(h?.course || '').toUpperCase() !== normCourse
      );
    }
    localStorage.setItem(VISUALS_HISTORY_KEY, JSON.stringify(remaining));
  } catch {
    // ignore localStorage failure
  }

  const uid = getAuthenticatedUid();
  if (!uid) return remaining;

  const path = `users/${uid}/visuals`;
  const visualsRef = collection(db, 'users', uid, 'visuals');
  const q = query(visualsRef, where('userId', '==', uid), limit(100));

  Promise.resolve(profileReadyPromise)
    .then(() => getDocs(q))
    .then((snapshot) => {
      const docsToDelete = normCourse
        ? snapshot.docs.filter((docSnap) => {
            const data = docSnap.data() || {};
            const c = String(data.course || resolveVisualCourse(data.moduleId, data.config)).toUpperCase();
            return c === normCourse;
          })
        : snapshot.docs;
      return Promise.allSettled(
        docsToDelete.map((docSnap) =>
          deleteDoc(doc(db, 'users', uid, 'visuals', docSnap.id))
        )
      );
    })
    .catch((error) => {
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch {
        // Non-fatal background sync error logged via handleFirestoreError
      }
    });

  return remaining;
}

export async function fetchVisualHistoryFromCloud() {
  const uid = getAuthenticatedUid();
  if (!uid) {
    return getVisualHistory();
  }

  const path = `users/${uid}/visuals`;
  try {
    const visualsRef = collection(db, 'users', uid, 'visuals');
    let snapshot;
    try {
      const orderedQ = query(visualsRef, where('userId', '==', uid), orderBy('createdAt', 'desc'), limit(100));
      snapshot = await getDocs(orderedQ);
    } catch (orderErr) {
      if (orderErr?.code === 'failed-precondition') {
        const fallbackQ = query(visualsRef, where('userId', '==', uid), limit(100));
        snapshot = await getDocs(fallbackQ);
      } else {
        throw orderErr;
      }
    }

    const cloudRecords = !snapshot.empty
      ? snapshot.docs.map((docSnap) => fromFirestoreNative(docSnap.data()))
      : [];
    const cloudIds = new Set(cloudRecords.map((item) => String(item?.id || '')));
    const localRecords = getVisualHistory();

    // Upload any local guest records missing from Firestore (up to 50)
    const pendingUploads = [];
    for (const localRec of localRecords) {
      if (!localRec || !localRec.id || !VALID_VISUAL_MODULES.has(localRec.moduleId)) continue;
      const cleanId = sanitizeId(localRec.id);
      if (!cleanId || cloudIds.has(String(localRec.id))) continue;

      const course = resolveVisualCourse(localRec.moduleId, localRec.config || {});
      const normSource = VALID_VISUAL_SOURCES.has(String(localRec.source || '').toUpperCase())
        ? String(localRec.source).toUpperCase()
        : 'SAVE';
      const cloudRecord = {
        id: cleanId,
        userId: uid,
        moduleId: localRec.moduleId,
        course,
        source: normSource,
        timestamp: String(localRec.timestamp || '').slice(0, 40) || 'GUEST RECORD',
        description: String(localRec.description || '').slice(0, 200) || localRec.moduleId,
        config: toFirestoreNative(localRec.config || {}),
        createdAt: serverTimestamp(),
      };
      pendingUploads.push(
        Promise.resolve(profileReadyPromise)
          .then(() => setDoc(doc(db, 'users', uid, 'visuals', cleanId), cloudRecord))
          .catch(() => {})
      );
      if (pendingUploads.length >= 50) break;
    }
    if (pendingUploads.length > 0) {
      await Promise.allSettled(pendingUploads);
    }

    if (cloudRecords.length > 0 || localRecords.length > 0) {
      const seen = new Set();
      const merged = [];
      for (const item of [...cloudRecords, ...localRecords]) {
        if (item && item.id && !seen.has(String(item.id))) {
          seen.add(String(item.id));
          merged.push(item);
        }
      }
      merged.sort((a, b) => getRecordSortKey(b) - getRecordSortKey(a));
      const bounded = merged.slice(0, 50);
      localStorage.setItem(VISUALS_HISTORY_KEY, JSON.stringify(bounded));
      return bounded;
    }
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, path);
    } catch {
      // Fall back to local cache gracefully
    }
  }
  return getVisualHistory();
}

/* ── Bug Reports (Silent Google Forms Submission) ── */

const GFORMS_BUG_REPORT_ENDPOINT =
  'https://docs.google.com/forms/d/e/1FAIpQLScpj9S9qtJfbMsay4f4WRj3ZH6RT_hseEar2Z7B3OvyyYQ1rw/formResponse';
const GFORMS_BUG_REPORT_FIELD = 'entry.678001132';
const APP_VERSION_LABEL = 'v4.7.0';

export async function submitBugReport({
  type = 'Bug Report',
  module = 'Other',
  severity = 'Medium',
  category = '',
  description = '',
  contact = '',
} = {}) {
  const cleanDescription = String(description || '').trim().slice(0, 2000);
  if (!cleanDescription) {
    return { ok: false, error: 'EMPTY_DESCRIPTION' };
  }
  const cleanType = String(type || 'Bug Report').trim().slice(0, 40);
  const cleanModule = String(module || 'Other').trim().slice(0, 80);
  const cleanSeverity = String(severity || 'Medium').trim().slice(0, 40);
  const cleanCategory = String(category || '').trim().slice(0, 80);
  const cleanContact = String(contact || '').trim().slice(0, 200);
  const isRecommendation = cleanType.toLowerCase().includes('recommend');

  let hash = '';
  let theme = '';
  let viewport = '';
  let userAgent = '';
  try {
    hash = window.location.hash || '/';
    theme = document.documentElement.getAttribute('data-theme') || 'dark';
    viewport = `${window.innerWidth}x${window.innerHeight}`;
    userAgent = navigator.userAgent || '';
  } catch {
    // Non-browser context: skip client metadata
  }

  const report = [
    `Version: ${APP_VERSION_LABEL}`,
    `Type: ${cleanType}`,
    isRecommendation
      ? `Category: ${cleanCategory || 'General Suggestion'}`
      : `Severity: ${cleanSeverity}`,
    `Module: ${cleanModule}`,
    `Description: ${cleanDescription}`,
    cleanContact ? `Contact: ${cleanContact}` : null,
    '--- Client Context ---',
    `Route: ${hash}`,
    `Theme: ${theme}`,
    `Viewport: ${viewport}`,
    `User Agent: ${userAgent}`,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const formData = new URLSearchParams();
    formData.append(GFORMS_BUG_REPORT_FIELD, report);
    formData.append('fvv', '1');
    formData.append('pageHistory', '0');

    await fetch(GFORMS_BUG_REPORT_ENDPOINT, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData,
    });
  } catch (gFormsErr) {
    console.warn('Silent Google Forms bug report warning:', gFormsErr);
  }

  return { ok: true };
}

/* ── Ratings & App Reviews ── */

const GFORMS_RATING_ENDPOINT =
  'https://docs.google.com/forms/d/e/1FAIpQLSc5GSt5hejpWeBDFF-03HuPMcH6P9OPRQjw24CN7mJCjN4E_g/formResponse';
const GFORMS_RATING_FIELD = 'entry.678001132';

export async function saveRating(rating, comment = '') {
  const numericRating = Math.min(5, Math.max(1, Number(rating) || 5));
  const cleanComment = String(comment || '').trim().slice(0, 500);
  const localPayload = {
    rating: numericRating,
    comment: cleanComment,
    submittedAt: new Date().toISOString(),
  };

  // 1. Silent Background Submission to Google Forms
  try {
    const formData = new URLSearchParams();
    formData.append(GFORMS_RATING_FIELD, String(numericRating));
    formData.append('fvv', '1');
    formData.append('pageHistory', '0');

    await fetch(GFORMS_RATING_ENDPOINT, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData,
    });
  } catch (gFormsErr) {
    console.warn('Silent Google Forms upload warning:', gFormsErr);
  }

  // 2. Persist to Firestore when signed in with verified Google account
  const uid = getAuthenticatedUid();
  if (uid) {
    const ratingId = sanitizeId(`${uid}_${Date.now()}`);
    const path = `ratings/${ratingId}`;
    try {
      await setDoc(doc(db, 'ratings', ratingId), {
        rating: numericRating,
        comment: cleanComment,
        userId: uid,
        submittedAt: serverTimestamp(),
      });
      return { success: true, cloudSynced: true };
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, path);
      } catch {
        // Cache locally below
      }
    }
  }

  // Local fallback for guest users
  try {
    const stored = JSON.parse(localStorage.getItem(RATINGS_KEY) || '[]');
    stored.push(localPayload);
    localStorage.setItem(RATINGS_KEY, JSON.stringify(stored));
  } catch {
    // ignore
  }
  return { success: true, localOnly: true };
}

/* ── Daily Reset Email Reminder Preferences ── */

export const VALID_REMINDER_HOURS = [1, 2, 3, 6];

export function isValidIanaTimezone(tz) {
  if (typeof tz !== 'string' || !tz.trim() || tz.length > 64) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
}

export function getDetectedTimezone() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isValidIanaTimezone(tz) ? tz : 'UTC';
  } catch {
    return 'UTC';
  }
}

export const DEFAULT_REMINDER_PREFS = {
  emailRemindersEnabled: false,
  reminderHoursBeforeReset: 2,
  reminderTimezone: 'UTC',
  reminderOnlyWhenStreakAtRisk: false,
  lastReminderDateKey: null,
};

function normalizeReminderPrefs(raw = {}) {
  const rawHours = Number(raw?.reminderHoursBeforeReset);
  const reminderHoursBeforeReset = VALID_REMINDER_HOURS.includes(rawHours) ? rawHours : 2;
  const rawTz = typeof raw?.reminderTimezone === 'string' ? raw.reminderTimezone.trim() : '';
  const reminderTimezone = isValidIanaTimezone(rawTz) ? rawTz : getDetectedTimezone();
  return {
    emailRemindersEnabled: Boolean(raw?.emailRemindersEnabled),
    reminderHoursBeforeReset,
    reminderTimezone,
    reminderOnlyWhenStreakAtRisk: Boolean(raw?.reminderOnlyWhenStreakAtRisk),
    lastReminderDateKey: typeof raw?.lastReminderDateKey === 'string' ? raw.lastReminderDateKey : null,
  };
}

export async function fetchReminderPreferences() {
  const uid = getAuthenticatedUid();
  if (!uid) {
    return normalizeReminderPrefs({});
  }
  const path = `users/${uid}`;
  try {
    await Promise.resolve(profileReadyPromise);
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) {
      return normalizeReminderPrefs({});
    }
    return normalizeReminderPrefs(snap.data() || {});
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.GET, path);
    } catch {
      // Fall back to defaults
    }
    return normalizeReminderPrefs({});
  }
}

export async function updateReminderPreferences({
  emailRemindersEnabled,
  reminderHoursBeforeReset,
  reminderTimezone,
  reminderOnlyWhenStreakAtRisk,
} = {}) {
  const currentUser = auth.currentUser;
  const uid = getAuthenticatedUid();
  if (!uid || !currentUser) {
    return { ok: false, error: 'NOT_SIGNED_IN' };
  }

  const parsedHours = Number(reminderHoursBeforeReset);
  const safeHours = VALID_REMINDER_HOURS.includes(parsedHours) ? parsedHours : 2;
  const cleanTz = isValidIanaTimezone(reminderTimezone)
    ? String(reminderTimezone).trim()
    : getDetectedTimezone();

  const requestPrefs = {
    emailRemindersEnabled: Boolean(emailRemindersEnabled),
    reminderHoursBeforeReset: safeHours,
    reminderTimezone: cleanTz,
    reminderOnlyWhenStreakAtRisk: Boolean(reminderOnlyWhenStreakAtRisk),
  };

  try {
    const idToken = await currentUser.getIdToken();
    const res = await fetch('/api/reminder-preferences', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(requestPrefs),
    });

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await res.json();
      if (res.ok && data?.ok) {
        return {
          ok: true,
          prefs: normalizeReminderPrefs(data.prefs || requestPrefs),
        };
      }
      return {
        ok: false,
        error: data?.error || 'FAILED_TO_SAVE_PREFERENCES',
      };
    }

    const isLocalHost =
      typeof window !== 'undefined' &&
      /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);
    if (!isLocalHost || res.status !== 404) {
      return {
        ok: false,
        error: `SERVER ERROR (HTTP ${res.status}) SAVING REMINDER PREFERENCES.`,
      };
    }
  } catch {
    // Only fall back to direct Firestore update on local Vite dev if /api route is absent
    const isLocalHost =
      typeof window !== 'undefined' &&
      /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);
    if (!isLocalHost) {
      return {
        ok: false,
        error: 'NETWORK ERROR SAVING REMINDER PREFERENCES.',
      };
    }
  }

  // Local Vite dev fallback via client Firestore updateDoc
  const payload = {
    ...requestPrefs,
    updatedAt: serverTimestamp(),
  };
  const path = `users/${uid}`;
  try {
    await Promise.resolve(profileReadyPromise);
    await updateDoc(doc(db, 'users', uid), payload);
    return {
      ok: true,
      prefs: normalizeReminderPrefs(payload),
    };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } catch {
      // Structured error logged
    }
    return {
      ok: false,
      error: error?.message || 'FAILED_TO_SAVE_PREFERENCES',
    };
  }
}

export async function sendTestReminderEmail() {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.uid || !currentUser.emailVerified) {
    return { ok: false, error: 'SIGN IN WITH A VERIFIED GOOGLE ACCOUNT FIRST.' };
  }

  try {
    const idToken = await currentUser.getIdToken();
    const res = await fetch('/api/send-test-reminder', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        timezone: getDetectedTimezone(),
      }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      const isLocalHost =
        typeof window !== 'undefined' &&
        /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);
      if (isLocalHost && res.status === 404) {
        return {
          ok: false,
          error: 'TEST EMAIL ENDPOINT UNAVAILABLE IN LOCAL VITE DEV. USE VERCEL PREVIEW/PRODUCTION OR VERCEL DEV.',
        };
      }
      return {
        ok: false,
        status: res.status,
        error: `SERVER ERROR (HTTP ${res.status}) REACHING /api/send-test-reminder. CHECK VERCEL FUNCTION LOGS.`,
      };
    }

    const data = await res.json();
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        status: res.status,
        error: data?.error || 'FAILED TO SEND TEST REMINDER EMAIL.',
      };
    }
    return { ok: true, sentTo: data.sentTo || currentUser.email, timezone: data.timezone };
  } catch (error) {
    return {
      ok: false,
      error: error?.message || 'NETWORK ERROR SENDING TEST EMAIL.',
    };
  }
}
