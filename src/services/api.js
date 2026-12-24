import { supabase, OperationType, handleSupabaseError } from './supabase';
import { CHALLENGE_KEYS, getDayKey, isCurrentDailyDate } from './dailyChallengesService';
import { getMonthKey, getIsoWeekKey } from './challengeStatsService';
import { shiftDateKey } from './streakService';
import {
  VALID_VISUAL_MODULES,
  VALID_VISUAL_SOURCES,
  resolveVisualCourse,
  buildVisualAutoDescription,
} from './visual/visualModulesRegistry';
import { clearUserNotificationState, APP_RELEASE_VERSION } from './notificationService';

/**
 * api.js — Storage & Cloud Synchronization Service for Operations Daily (v5.0.2)
 * Handles user-scoped Supabase Postgres persistence (native jsonb) when authenticated
 * via Google OAuth, with seamless localStorage fallback for guest sessions.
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

let activeSessionUser = null;
export function setActiveSessionUser(user) {
  activeSessionUser = user || null;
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
  if (supabase && activeSessionUser?.uid && activeSessionUser?.emailVerified) {
    return activeSessionUser.uid;
  }
  return null;
}

async function getAccessToken() {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
}

function sanitizeId(raw) {
  return String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
}

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function toJsonObject(val) {
  return isPlainObject(val) ? val : {};
}

/* ── Row Mappers (Postgres snake_case ↔ Client camelCase) ── */

function mapSolveRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    timestamp: row.timestamp_label,
    description: row.description,
    details: toJsonObject(row.details),
    createdAt: row.created_at,
  };
}

function mapChallengeRow(row) {
  return {
    dateKey: row.date_key,
    userId: row.user_id,
    type: row.track,
    course: row.course,
    solvedAt: row.solved_at,
    isLiveSolve: Boolean(row.is_live_solve),
    model: toJsonObject(row.model),
  };
}

function mapVisualRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    moduleId: row.module_id,
    course: row.course,
    source: row.source,
    timestamp: row.timestamp_label,
    description: row.description,
    config: toJsonObject(row.config),
    createdAt: row.created_at,
  };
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
  if (!uid || !supabase) return remaining;

  const path = `solver_history/${uid}`;
  Promise.resolve(profileReadyPromise)
    .then(() => {
      let query = supabase.from('solver_history').delete().eq('user_id', uid);
      if (typeSet && typeSet.size > 0) {
        query = query.in('type', Array.from(typeSet));
      }
      return query;
    })
    .then(({ error }) => {
      if (error) throw error;
    })
    .catch((error) => {
      try {
        handleSupabaseError(error, OperationType.DELETE, path);
      } catch {
        // Non-fatal background sync error logged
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
    if (uid && supabase && cleanId) {
      const path = `solver_history/${uid}/${cleanId}`;
      supabase
        .from('solver_history')
        .delete()
        .eq('user_id', uid)
        .eq('id', cleanId)
        .then(({ error }) => {
          if (error) throw error;
        })
        .catch((error) => {
          try {
            handleSupabaseError(error, OperationType.DELETE, path);
          } catch {
            // Non-fatal background sync error logged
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
  if (!uid || !supabase) {
    return getSolveHistory();
  }

  const path = `solver_history/${uid}`;
  try {
    const { data, error } = await supabase
      .from('solver_history')
      .select('id, user_id, type, timestamp_label, description, details, created_at')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw error;

    const cloudRecords = Array.isArray(data) ? data.map(mapSolveRow) : [];
    const cloudIds = new Set(cloudRecords.map((item) => String(item?.id || '')));
    const localRecords = getSolveHistory();

    // Upload any local guest solve records missing from Postgres (up to 50)
    const pendingRows = [];
    for (const localRec of localRecords) {
      if (!localRec || !localRec.id) continue;
      const cleanId = sanitizeId(localRec.id);
      if (!cleanId || cloudIds.has(String(localRec.id))) continue;
      const normType = VALID_SOLVE_TYPES.has(String(localRec.type || '').toUpperCase())
        ? String(localRec.type).toUpperCase()
        : 'LP';
      pendingRows.push({
        id: cleanId,
        user_id: uid,
        type: normType,
        timestamp_label: String(localRec.timestamp || '').slice(0, 40) || 'GUEST RECORD',
        description: String(localRec.description || '').slice(0, 200) || `SOLVED ${normType}`,
        details: toJsonObject(localRec.details),
        created_at: localRec.createdAt || new Date().toISOString(),
      });
      if (pendingRows.length >= 50) break;
    }

    if (pendingRows.length > 0) {
      await Promise.resolve(profileReadyPromise);
      await supabase
        .from('solver_history')
        .upsert(pendingRows, { onConflict: 'user_id,id', ignoreDuplicates: true });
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
      localStorage.setItem(SOLVE_HISTORY_KEY, JSON.stringify(bounded));
      return bounded;
    }
  } catch (error) {
    try {
      handleSupabaseError(error, OperationType.LIST, path);
    } catch {
      // Fall back to local cache gracefully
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
    if (uid && supabase) {
      const path = `solver_history/${uid}/${recordId}`;
      Promise.resolve(profileReadyPromise)
        .then(() =>
          supabase.from('solver_history').insert({
            id: recordId,
            user_id: uid,
            type: normType,
            timestamp_label: localRecord.timestamp,
            description: localRecord.description,
            details: toJsonObject(details),
            created_at: localRecord.createdAt,
          })
        )
        .then(({ error }) => {
          if (error) throw error;
        })
        .catch((error) => {
          try {
            handleSupabaseError(error, OperationType.CREATE, path);
          } catch {
            // Local copy already saved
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
  const cleanDateKey = String(dateKey || '').slice(0, 10);
  const key = CHALLENGE_KEYS[normType] || CHALLENGE_KEYS.LP;
  const isLiveSolve =
    typeof options.isLiveSolve === 'boolean'
      ? options.isLiveSolve
      : isCurrentDailyDate(cleanDateKey);

  try {
    const data = getChallengeHistory(normType);
    const nowIso = new Date().toISOString();
    const localRecord = {
      dateKey: cleanDateKey,
      type: normType,
      solvedAt: nowIso,
      isLiveSolve,
      model: modelSnapshot,
    };
    data[cleanDateKey] = localRecord;
    localStorage.setItem(key, JSON.stringify(data));
    notifyChallengeHistoryUpdated();

    const uid = getAuthenticatedUid();
    if (uid && supabase && /^\d{4}-\d{2}-\d{2}$/.test(cleanDateKey)) {
      const path = `challenge_solves/${uid}/${normType}_${cleanDateKey}`;
      Promise.resolve(profileReadyPromise)
        .then(() =>
          supabase.from('challenge_solves').upsert(
            {
              user_id: uid,
              track: normType,
              date_key: cleanDateKey,
              is_live_solve: isLiveSolve,
              model: toJsonObject(modelSnapshot),
              solved_at: nowIso,
            },
            { onConflict: 'user_id,track,date_key' }
          )
        )
        .then(({ error }) => {
          if (error) throw error;
        })
        .catch((error) => {
          try {
            handleSupabaseError(error, OperationType.WRITE, path);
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
 * Fetches all 14 challenge tracks in a single Postgres query,
 * merges & uploads any missing local guest records (so guest streaks carry over),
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
  if (!uid || !supabase) {
    return result;
  }

  const localBeforeMerge = {};
  Object.keys(result).forEach((track) => {
    localBeforeMerge[track] = { ...(result[track] || {}) };
  });

  const path = `challenge_solves/${uid}`;
  try {
    const { data, error } = await supabase
      .from('challenge_solves')
      .select('user_id, track, date_key, course, is_live_solve, model, solved_at')
      .eq('user_id', uid)
      .order('solved_at', { ascending: false })
      .limit(1000);

    if (error) throw error;

    const cloudKeys = new Set();
    if (Array.isArray(data) && data.length > 0) {
      data.forEach((row) => {
        const mapped = mapChallengeRow(row);
        const t = String(mapped.type || '').toUpperCase();
        if (VALID_CHALLENGE_TYPES.has(t) && mapped.dateKey) {
          cloudKeys.add(`${t}_${mapped.dateKey}`);
          result[t][mapped.dateKey] = mapped;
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

    // Upload any local guest challenge solves missing from Postgres (up to 200 per sync)
    const pendingRows = [];
    for (const [track, trackRecords] of Object.entries(localBeforeMerge)) {
      if (!VALID_CHALLENGE_TYPES.has(track) || !trackRecords) continue;
      for (const [dk, localRec] of Object.entries(trackRecords)) {
        const cleanDateKey = String(dk || '').slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDateKey) || !localRec) continue;
        if (cloudKeys.has(`${track}_${cleanDateKey}`)) continue;

        const solvedDt = localRec.solvedAt ? new Date(localRec.solvedAt) : null;
        const inferredLive =
          solvedDt && !Number.isNaN(solvedDt.getTime()) ? getDayKey(solvedDt) === cleanDateKey : false;
        const isLiveSolve = typeof localRec.isLiveSolve === 'boolean' ? localRec.isLiveSolve : inferredLive;

        pendingRows.push({
          user_id: uid,
          track,
          date_key: cleanDateKey,
          is_live_solve: isLiveSolve,
          model: toJsonObject(localRec.model),
          solved_at:
            solvedDt && !Number.isNaN(solvedDt.getTime())
              ? solvedDt.toISOString()
              : new Date().toISOString(),
        });
        if (pendingRows.length >= 200) break;
      }
      if (pendingRows.length >= 200) break;
    }

    if (pendingRows.length > 0) {
      await Promise.resolve(profileReadyPromise);
      await supabase
        .from('challenge_solves')
        .upsert(pendingRows, { onConflict: 'user_id,track,date_key', ignoreDuplicates: true });
    }

    notifyChallengeHistoryUpdated();
  } catch (error) {
    try {
      handleSupabaseError(error, OperationType.LIST, path);
    } catch {
      // Fallback to local caches
    }
  }

  return result;
}

/**
 * Synchronizes user-scoped cloud records (solve history + challenge tracks + visuals history)
 * immediately after Google OAuth Sign-In.
 */
export async function syncUserCloudData() {
  const uid = getAuthenticatedUid();
  if (!uid || !supabase) return { synced: false };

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
    const safeConfig = toJsonObject(config);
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
    if (uid && supabase) {
      const path = `visual_history/${uid}/${recordId}`;
      Promise.resolve(profileReadyPromise)
        .then(() =>
          supabase.from('visual_history').insert({
            id: recordId,
            user_id: uid,
            module_id: slug,
            course,
            source: normSource,
            timestamp_label: localRecord.timestamp,
            description: localRecord.description,
            config: safeConfig,
            created_at: localRecord.createdAt,
          })
        )
        .then(({ error }) => {
          if (error) throw error;
        })
        .catch((error) => {
          try {
            handleSupabaseError(error, OperationType.CREATE, path);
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
  if (uid && supabase && cleanId) {
    const path = `visual_history/${uid}/${cleanId}`;
    Promise.resolve(profileReadyPromise)
      .then(() =>
        supabase
          .from('visual_history')
          .update({ description: cleanDesc })
          .eq('user_id', uid)
          .eq('id', cleanId)
      )
      .then(({ error }) => {
        if (error) throw error;
      })
      .catch((error) => {
        try {
          handleSupabaseError(error, OperationType.UPDATE, path);
        } catch {
          // Non-fatal background sync error logged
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
    if (uid && supabase && cleanId) {
      const path = `visual_history/${uid}/${cleanId}`;
      supabase
        .from('visual_history')
        .delete()
        .eq('user_id', uid)
        .eq('id', cleanId)
        .then(({ error }) => {
          if (error) throw error;
        })
        .catch((error) => {
          try {
            handleSupabaseError(error, OperationType.DELETE, path);
          } catch {
            // Non-fatal background sync error logged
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
        (h) =>
          resolveVisualCourse(h?.moduleId, h?.config) !== normCourse &&
          String(h?.course || '').toUpperCase() !== normCourse
      );
    }
    localStorage.setItem(VISUALS_HISTORY_KEY, JSON.stringify(remaining));
  } catch {
    // ignore localStorage failure
  }

  const uid = getAuthenticatedUid();
  if (!uid || !supabase) return remaining;

  const path = `visual_history/${uid}`;
  Promise.resolve(profileReadyPromise)
    .then(() => {
      let query = supabase.from('visual_history').delete().eq('user_id', uid);
      if (normCourse) {
        query = query.eq('course', normCourse);
      }
      return query;
    })
    .then(({ error }) => {
      if (error) throw error;
    })
    .catch((error) => {
      try {
        handleSupabaseError(error, OperationType.DELETE, path);
      } catch {
        // Non-fatal background sync error logged
      }
    });

  return remaining;
}

export async function fetchVisualHistoryFromCloud() {
  const uid = getAuthenticatedUid();
  if (!uid || !supabase) {
    return getVisualHistory();
  }

  const path = `visual_history/${uid}`;
  try {
    const { data, error } = await supabase
      .from('visual_history')
      .select('id, user_id, module_id, course, source, timestamp_label, description, config, created_at')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw error;

    const cloudRecords = Array.isArray(data) ? data.map(mapVisualRow) : [];
    const cloudIds = new Set(cloudRecords.map((item) => String(item?.id || '')));
    const localRecords = getVisualHistory();

    // Upload any local guest records missing from Postgres (up to 50)
    const pendingRows = [];
    for (const localRec of localRecords) {
      if (!localRec || !localRec.id || !VALID_VISUAL_MODULES.has(localRec.moduleId)) continue;
      const cleanId = sanitizeId(localRec.id);
      if (!cleanId || cloudIds.has(String(localRec.id))) continue;

      const course = resolveVisualCourse(localRec.moduleId, localRec.config || {});
      const normSource = VALID_VISUAL_SOURCES.has(String(localRec.source || '').toUpperCase())
        ? String(localRec.source).toUpperCase()
        : 'SAVE';
      pendingRows.push({
        id: cleanId,
        user_id: uid,
        module_id: localRec.moduleId,
        course,
        source: normSource,
        timestamp_label: String(localRec.timestamp || '').slice(0, 40) || 'GUEST RECORD',
        description: String(localRec.description || '').slice(0, 200) || localRec.moduleId,
        config: toJsonObject(localRec.config),
        created_at: localRec.createdAt || new Date().toISOString(),
      });
      if (pendingRows.length >= 50) break;
    }

    if (pendingRows.length > 0) {
      await Promise.resolve(profileReadyPromise);
      await supabase
        .from('visual_history')
        .upsert(pendingRows, { onConflict: 'user_id,id', ignoreDuplicates: true });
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
      handleSupabaseError(error, OperationType.LIST, path);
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
const APP_VERSION_LABEL = `v${APP_RELEASE_VERSION}`;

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
    // Non-browser context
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

  // 2. Persist to Supabase Postgres when signed in with verified Google account
  const uid = getAuthenticatedUid();
  if (uid && supabase) {
    const ratingId = sanitizeId(`${uid}_${Date.now()}`);
    const path = `ratings/${ratingId}`;
    try {
      const { error } = await supabase.from('ratings').insert({
        id: ratingId,
        user_id: uid,
        rating: numericRating,
        comment: cleanComment,
      });
      if (error) throw error;
      return { success: true, cloudSynced: true };
    } catch (error) {
      try {
        handleSupabaseError(error, OperationType.CREATE, path);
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
  emailReleaseUpdatesEnabled: false,
  lastEmailedReleaseVersion: null,
};

function normalizeReminderPrefs(raw = {}) {
  const rawHours = Number(raw?.reminder_hours_before_reset ?? raw?.reminderHoursBeforeReset);
  const reminderHoursBeforeReset = VALID_REMINDER_HOURS.includes(rawHours) ? rawHours : 2;
  const rawTz = String(raw?.reminder_timezone ?? raw?.reminderTimezone ?? '').trim();
  const reminderTimezone = isValidIanaTimezone(rawTz) ? rawTz : getDetectedTimezone();
  const lastKey = raw?.last_reminder_date_key ?? raw?.lastReminderDateKey;
  const lastReleaseVer = raw?.last_emailed_release_version ?? raw?.lastEmailedReleaseVersion;
  return {
    emailRemindersEnabled: Boolean(raw?.email_reminders_enabled ?? raw?.emailRemindersEnabled),
    reminderHoursBeforeReset,
    reminderTimezone,
    reminderOnlyWhenStreakAtRisk: Boolean(
      raw?.reminder_only_when_streak_at_risk ?? raw?.reminderOnlyWhenStreakAtRisk
    ),
    lastReminderDateKey: typeof lastKey === 'string' ? lastKey : null,
    emailReleaseUpdatesEnabled: Boolean(
      raw?.email_release_updates_enabled ?? raw?.emailReleaseUpdatesEnabled
    ),
    lastEmailedReleaseVersion: typeof lastReleaseVer === 'string' ? lastReleaseVer : null,
  };
}

export async function fetchReminderPreferences() {
  const uid = getAuthenticatedUid();
  if (!uid || !supabase) {
    return normalizeReminderPrefs({});
  }
  const path = `profiles/${uid}`;
  try {
    await Promise.resolve(profileReadyPromise);
    const { data, error } = await supabase
      .from('profiles')
      .select(
        'email_reminders_enabled, reminder_hours_before_reset, reminder_timezone, reminder_only_when_streak_at_risk, last_reminder_date_key, email_release_updates_enabled, last_emailed_release_version'
      )
      .eq('id', uid)
      .maybeSingle();

    if (error) throw error;
    return normalizeReminderPrefs(data || {});
  } catch (error) {
    try {
      handleSupabaseError(error, OperationType.GET, path);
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
  emailReleaseUpdatesEnabled,
} = {}) {
  const uid = getAuthenticatedUid();
  if (!uid || !supabase) {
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
  if (typeof emailReleaseUpdatesEnabled === 'boolean') {
    requestPrefs.emailReleaseUpdatesEnabled = emailReleaseUpdatesEnabled;
  }

  try {
    const accessToken = await getAccessToken();
    if (!accessToken) {
      return { ok: false, error: 'SESSION_EXPIRED' };
    }

    const res = await fetch('/api/reminder-preferences', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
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

  // Local Vite dev fallback via direct Supabase RLS update
  const path = `profiles/${uid}`;
  try {
    await Promise.resolve(profileReadyPromise);
    const updatePatch = {
      email_reminders_enabled: requestPrefs.emailRemindersEnabled,
      reminder_hours_before_reset: requestPrefs.reminderHoursBeforeReset,
      reminder_timezone: requestPrefs.reminderTimezone,
      reminder_only_when_streak_at_risk: requestPrefs.reminderOnlyWhenStreakAtRisk,
    };
    if (typeof requestPrefs.emailReleaseUpdatesEnabled === 'boolean') {
      updatePatch.email_release_updates_enabled = requestPrefs.emailReleaseUpdatesEnabled;
    }
    const { data, error } = await supabase
      .from('profiles')
      .update(updatePatch)
      .eq('id', uid)
      .select(
        'email_reminders_enabled, reminder_hours_before_reset, reminder_timezone, reminder_only_when_streak_at_risk, last_reminder_date_key, email_release_updates_enabled, last_emailed_release_version'
      )
      .single();

    if (error) throw error;
    return {
      ok: true,
      prefs: normalizeReminderPrefs(data || requestPrefs),
    };
  } catch (error) {
    try {
      handleSupabaseError(error, OperationType.UPDATE, path);
    } catch {
      // Structured error logged
    }
    return {
      ok: false,
      error: error?.message || 'FAILED_TO_SAVE_PREFERENCES',
    };
  }
}

export async function sendTestReminderEmail(type = 'reminder') {
  const uid = getAuthenticatedUid();
  if (!uid || !supabase) {
    return { ok: false, error: 'SIGN IN WITH A VERIFIED GOOGLE ACCOUNT FIRST.' };
  }

  const normalizedType = String(type || 'reminder').trim().toLowerCase() === 'release' ? 'release' : 'reminder';

  try {
    const accessToken = await getAccessToken();
    if (!accessToken) {
      return { ok: false, error: 'SIGN IN WITH A VERIFIED GOOGLE ACCOUNT FIRST.' };
    }

    const res = await fetch('/api/send-test-reminder', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        timezone: getDetectedTimezone(),
        type: normalizedType,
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
    return {
      ok: true,
      sentTo: data.sentTo || activeSessionUser?.email,
      timezone: data.timezone,
      type: data.type || normalizedType,
      version: data.version || null,
    };
  } catch (error) {
    return {
      ok: false,
      error: error?.message || 'NETWORK ERROR SENDING TEST EMAIL.',
    };
  }
}

/* ── Account Profile Display Username ── */

export async function updateDisplayName(nextDisplayName) {
  const uid = getAuthenticatedUid();
  if (!uid || !supabase) {
    return { ok: false, error: 'NOT_SIGNED_IN' };
  }

  const cleanName = String(nextDisplayName ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);

  if (cleanName.length < 1) {
    return { ok: false, error: 'DISPLAY USERNAME CANNOT BE EMPTY.' };
  }

  const path = `profiles/${uid}`;
  try {
    await Promise.resolve(profileReadyPromise);
    const { data, error } = await supabase
      .from('profiles')
      .update({ display_name: cleanName })
      .eq('id', uid)
      .select('display_name')
      .single();

    if (error) throw error;
    return {
      ok: true,
      displayName: data?.display_name || cleanName,
    };
  } catch (error) {
    try {
      handleSupabaseError(error, OperationType.UPDATE, path);
    } catch {
      // Structured error logged
    }
    return {
      ok: false,
      error: error?.message || 'FAILED TO UPDATE DISPLAY USERNAME.',
    };
  }
}

/* ── Daily Challenge Leaderboard & Public Alias (Supabase trigger-maintained) ── */

export const DEFAULT_LEADERBOARD_PREFS = {
  leaderboardOptIn: true,
  leaderboardDisplayName: '',
};

function sanitizeLeaderboardAlias(raw) {
  if (raw === undefined || raw === null) return '';
  return String(raw)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
}

function normalizeLeaderboardPrefs(raw = {}) {
  return {
    leaderboardOptIn: (raw?.leaderboard_opt_in ?? raw?.leaderboardOptIn) !== false,
    leaderboardDisplayName: sanitizeLeaderboardAlias(
      raw?.leaderboard_display_name ?? raw?.leaderboardDisplayName
    ),
  };
}

export async function fetchLeaderboardPreferences() {
  const uid = getAuthenticatedUid();
  if (!uid || !supabase) {
    return { ...DEFAULT_LEADERBOARD_PREFS };
  }
  const path = `profiles/${uid}`;
  try {
    await Promise.resolve(profileReadyPromise);
    const { data, error } = await supabase
      .from('profiles')
      .select('leaderboard_opt_in, leaderboard_display_name')
      .eq('id', uid)
      .maybeSingle();

    if (error) throw error;
    return normalizeLeaderboardPrefs(data || {});
  } catch (error) {
    try {
      handleSupabaseError(error, OperationType.GET, path);
    } catch {
      // Fall back to defaults
    }
    return { ...DEFAULT_LEADERBOARD_PREFS };
  }
}

/**
 * Updates leaderboard privacy/alias directly on `public.profiles` via RLS.
 * Postgres trigger `trg_profiles_leaderboard` automatically refreshes `public.leaderboard_stats`.
 */
export async function updateLeaderboardPreferences({
  leaderboardOptIn,
  leaderboardDisplayName,
} = {}) {
  const uid = getAuthenticatedUid();
  if (!uid || !supabase) {
    return { ok: false, error: 'NOT_SIGNED_IN' };
  }

  const patch = {};
  if (typeof leaderboardOptIn === 'boolean') {
    patch.leaderboard_opt_in = leaderboardOptIn;
  }
  if (leaderboardDisplayName !== undefined) {
    patch.leaderboard_display_name = sanitizeLeaderboardAlias(leaderboardDisplayName);
  }

  if (Object.keys(patch).length === 0) {
    const current = await fetchLeaderboardPreferences();
    return { ok: true, prefs: current };
  }

  const path = `profiles/${uid}`;
  try {
    await Promise.resolve(profileReadyPromise);
    const { data, error } = await supabase
      .from('profiles')
      .update(patch)
      .eq('id', uid)
      .select('leaderboard_opt_in, leaderboard_display_name')
      .single();

    if (error) throw error;
    return {
      ok: true,
      prefs: normalizeLeaderboardPrefs(data || patch),
    };
  } catch (error) {
    try {
      handleSupabaseError(error, OperationType.UPDATE, path);
    } catch {
      // Structured error logged
    }
    return {
      ok: false,
      error: error?.message || 'FAILED_TO_SAVE_LEADERBOARD_PREFS',
    };
  }
}

function mapLeaderboardRow(row, todayKey, currentMonthKey, currentWeekKey) {
  const yesterdayKey = shiftDateKey(todayKey, -1);
  const lastActive = typeof row?.last_active_date_key === 'string' ? row.last_active_date_key : null;
  const isStreakAlive = Boolean(lastActive && lastActive >= yesterdayKey);
  const rawCurrentStreak = Number(row?.current_streak) || 0;
  const effectiveCurrentStreak = isStreakAlive ? rawCurrentStreak : 0;

  return {
    uid: row?.user_id,
    displayName: sanitizeLeaderboardAlias(row?.display_name) || 'Operator',
    photoURL: typeof row?.photo_url === 'string' ? row.photo_url : '',
    isPublic: row?.is_public === true,
    totalLiveSolves: Number(row?.total_live_solves) || 0,
    monthlyLiveSolves: row?.month_key === currentMonthKey ? (Number(row?.monthly_live_solves) || 0) : 0,
    monthKey: typeof row?.month_key === 'string' ? row.month_key : '',
    weeklyLiveSolves: row?.week_key === currentWeekKey ? (Number(row?.weekly_live_solves) || 0) : 0,
    weekKey: typeof row?.week_key === 'string' ? row.week_key : '',
    currentStreak: effectiveCurrentStreak,
    longestStreak: Number(row?.longest_streak) || 0,
    totalActiveDays: Number(row?.total_active_days) || 0,
    lastActiveDateKey: lastActive,
    courseLiveSolves: {
      OR1: Number(row?.course_live_solves?.OR1) || 0,
      OR2: Number(row?.course_live_solves?.OR2) || 0,
      OM: Number(row?.course_live_solves?.OM) || 0,
    },
  };
}

function sortLeaderboardEntries(entries, metric) {
  const sorted = [...entries];
  sorted.sort((a, b) => {
    switch (metric) {
      case 'monthly':
        return (
          b.monthlyLiveSolves - a.monthlyLiveSolves ||
          b.totalLiveSolves - a.totalLiveSolves ||
          b.longestStreak - a.longestStreak
        );
      case 'weekly':
        return (
          b.weeklyLiveSolves - a.weeklyLiveSolves ||
          b.totalLiveSolves - a.totalLiveSolves ||
          b.longestStreak - a.longestStreak
        );
      case 'currentStreak':
        return (
          b.currentStreak - a.currentStreak ||
          b.totalLiveSolves - a.totalLiveSolves ||
          b.longestStreak - a.longestStreak
        );
      case 'longestStreak':
        return (
          b.longestStreak - a.longestStreak ||
          b.totalLiveSolves - a.totalLiveSolves ||
          b.currentStreak - a.currentStreak
        );
      case 'allTime':
      default:
        return (
          b.totalLiveSolves - a.totalLiveSolves ||
          b.longestStreak - a.longestStreak ||
          b.currentStreak - a.currentStreak
        );
    }
  });
  return sorted;
}

export async function fetchLeaderboard({
  metric = 'allTime',
  limitCount = 50,
  todayKey = getDayKey(),
} = {}) {
  const currentMonthKey = getMonthKey(todayKey);
  const currentWeekKey = getIsoWeekKey(todayKey);

  if (!supabase) {
    return {
      entries: [],
      monthKey: currentMonthKey,
      weekKey: currentWeekKey,
      fetchedAt: new Date().toISOString(),
    };
  }

  const safeLimit = Math.min(100, Math.max(1, Number(limitCount) || 50));
  let query = supabase
    .from('leaderboard_stats')
    .select(
      'user_id, display_name, photo_url, is_public, total_live_solves, monthly_live_solves, month_key, weekly_live_solves, week_key, current_streak, longest_streak, total_active_days, last_active_date_key, course_live_solves'
    )
    .eq('is_public', true);

  if (metric === 'monthly') {
    query = query
      .eq('month_key', currentMonthKey)
      .gt('monthly_live_solves', 0)
      .order('monthly_live_solves', { ascending: false });
  } else if (metric === 'weekly') {
    query = query
      .eq('week_key', currentWeekKey)
      .gt('weekly_live_solves', 0)
      .order('weekly_live_solves', { ascending: false });
  } else if (metric === 'currentStreak') {
    const yesterdayKey = shiftDateKey(todayKey, -1);
    query = query
      .gt('current_streak', 0)
      .gte('last_active_date_key', yesterdayKey)
      .order('current_streak', { ascending: false })
      .order('total_live_solves', { ascending: false });
  } else if (metric === 'longestStreak') {
    query = query
      .gt('longest_streak', 0)
      .order('longest_streak', { ascending: false })
      .order('total_live_solves', { ascending: false });
  } else {
    query = query
      .gt('total_live_solves', 0)
      .order('total_live_solves', { ascending: false })
      .order('longest_streak', { ascending: false });
  }

  const { data, error } = await query.limit(safeLimit);
  if (error) {
    try {
      handleSupabaseError(error, OperationType.LIST, 'leaderboard_stats');
    } catch {
      // Re-throw for UI error state
    }
    throw error;
  }

  let items = (Array.isArray(data) ? data : []).map((row) =>
    mapLeaderboardRow(row, todayKey, currentMonthKey, currentWeekKey)
  );

  // Filter out stale streaks if client date has moved ahead of last trigger run
  if (metric === 'currentStreak') {
    items = items.filter((item) => item.currentStreak > 0);
  }

  return {
    entries: sortLeaderboardEntries(items, metric).slice(0, safeLimit),
    monthKey: currentMonthKey,
    weekKey: currentWeekKey,
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchMyLeaderboardEntry(todayKey = getDayKey()) {
  const uid = getAuthenticatedUid();
  if (!uid || !supabase) return null;
  const path = `leaderboard_stats/${uid}`;
  try {
    const { data, error } = await supabase
      .from('leaderboard_stats')
      .select(
        'user_id, display_name, photo_url, is_public, total_live_solves, monthly_live_solves, month_key, weekly_live_solves, week_key, current_streak, longest_streak, total_active_days, last_active_date_key, course_live_solves'
      )
      .eq('user_id', uid)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;
    return mapLeaderboardRow(data, todayKey, getMonthKey(todayKey), getIsoWeekKey(todayKey));
  } catch (error) {
    try {
      handleSupabaseError(error, OperationType.GET, path);
    } catch {
      // non-fatal
    }
    return null;
  }
}
