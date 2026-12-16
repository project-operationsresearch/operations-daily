import { db, auth, OperationType, handleFirestoreError } from './firebase';
import {
  doc,
  setDoc,
  getDocs,
  collection,
  query,
  where,
  orderBy,
  limit,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { CHALLENGE_KEYS } from './dailyChallengesService';

/**
 * api.js — Storage & Cloud Synchronization Service for Operations Daily
 * Handles user-scoped Firestore persistence when authenticated via Google Sign-In,
 * with seamless localStorage fallback for guest sessions.
 */

export { CHALLENGE_KEYS };

const SOLVE_HISTORY_KEY = 'operations_daily_solve_history';
const RATINGS_KEY = 'operations_daily_ratings';

let profileReadyPromise = Promise.resolve();
export function setProfileReadyPromise(promise) {
  profileReadyPromise = Promise.resolve(promise).catch(() => {});
}

export function clearUserLocalCaches() {
  try {
    localStorage.removeItem(SOLVE_HISTORY_KEY);
    localStorage.removeItem(RATINGS_KEY);
    Object.values(CHALLENGE_KEYS).forEach((key) => {
      if (key) localStorage.removeItem(key);
    });
  } catch {
    // ignore storage access errors
  }
}
const VALID_SOLVE_TYPES = new Set([
  'LP', 'IP', 'SA', 'SENSITIVITY', 'TP', 'AS', 'SR', 'NF', 'PS',
  'DP', 'QT', 'MC', 'IC', 'DA', 'DT', 'GT', 'GP', 'NLP',
  'ST', 'FL', 'LY', 'FC', 'CB', 'LQ',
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

export function markChallengeAsSolved(type = 'LP', dateKey, modelSnapshot = {}) {
  const normType = VALID_CHALLENGE_TYPES.has(String(type).toUpperCase())
    ? String(type).toUpperCase()
    : 'LP';
  const cleanDateKey = sanitizeId(dateKey).slice(0, 32);
  const key = CHALLENGE_KEYS[normType] || CHALLENGE_KEYS.LP;
  try {
    const data = getChallengeHistory(normType);
    const localRecord = {
      dateKey: cleanDateKey,
      type: normType,
      solvedAt: new Date().toISOString(),
      model: modelSnapshot,
    };
    data[cleanDateKey] = localRecord;
    localStorage.setItem(key, JSON.stringify(data));

    const uid = getAuthenticatedUid();
    if (uid && cleanDateKey) {
      const challengeDocId = sanitizeId(`${normType}_${cleanDateKey}`);
      const path = `users/${uid}/challenges/${challengeDocId}`;
      const cloudRecord = {
        dateKey: cleanDateKey,
        userId: uid,
        type: normType,
        solvedAt: serverTimestamp(),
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
 * Fetches all 4 challenge tracks (LP, IP, SA, SP) in a single batched Firestore read,
 * merges with localStorage caches, persists them, and returns `{ LP, IP, SA, SP }`.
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
    if (!snapshot.empty) {
      snapshot.docs.forEach((docSnap) => {
        const item = fromFirestoreNative(docSnap.data());
        const t = String(item?.type || '').toUpperCase();
        if (VALID_CHALLENGE_TYPES.has(t) && item.dateKey) {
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
 * Synchronizes user-scoped cloud records (solve history + all challenge tracks)
 * immediately after Google Sign-In.
 */
export async function syncUserCloudData() {
  const uid = getAuthenticatedUid();
  if (!uid) return { synced: false };

  await Promise.allSettled([
    fetchSolveHistoryFromCloud(),
    fetchAllChallengeHistoryFromCloud(),
  ]);
  return { synced: true, syncedAt: new Date().toISOString() };
}

/* ── Bug Reports (Silent Google Forms Submission) ── */

const GFORMS_BUG_REPORT_ENDPOINT =
  'https://docs.google.com/forms/d/e/1FAIpQLScpj9S9qtJfbMsay4f4WRj3ZH6RT_hseEar2Z7B3OvyyYQ1rw/formResponse';
const GFORMS_BUG_REPORT_FIELD = 'entry.678001132';
const APP_VERSION_LABEL = 'v4.0.0';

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
